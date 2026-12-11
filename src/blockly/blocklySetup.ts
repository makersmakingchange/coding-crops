/**
 * @license
 * Copyright 2026 Neil Squire Society - Makers Making Change
 * SPDX-License-Identifier: Apache-2.0
 */

import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import DarkTheme from '@blockly/theme-dark';
import {installAllBlocks as installColourBlocks} from '@blockly/field-colour';
import {WorkspaceSearch} from '@blockly/plugin-workspace-search';
import {CrossTabCopyPaste} from "@blockly/plugin-cross-tab-copy-paste";
import {javascriptGenerator} from 'blockly/javascript';

import {farmBlocks} from './blocks/farmBlocks';
import {forBlock} from './generators/farmGenerators';
import {ariaBlock} from "./generators/mathGenerators";

import {ToolboxDefinition} from "blockly/core/utils/toolbox";
import {save, load} from './serialization';
import {toolboxMap} from './toolboxes';
import '../styles/index.css';
import {WorkspaceSvg} from "blockly";
import {registerFarmFieldNumber} from "./fields/FarmFieldNumber";

let copyPastePluginInitialized = false;
let workspaceInitialized = false;
let workspaceId = 'coding-crops-workspace';

export function setupBlockly(blocklyContainer: HTMLElement,
                             level: number,
                             onWorkspaceChange?: () => void,) {
    if (!copyPastePluginInitialized) {
        const crossTabOptions = {
            contextMenu: false,
            shortcut: true,
        };
        const plugin = new CrossTabCopyPaste();
        // @ts-ignore
        plugin.init(crossTabOptions, () => {
            console.log('Use this error callback to handle TypeError while pasting');
        });

        addBlocks();
        registerFarmFieldNumber();
        copyPastePluginInitialized = true;
    }

    if (!workspaceInitialized) {
        const ws = Blockly.inject(blocklyContainer, {
            toolbox: toolboxMap[level],
            media: '/assets/blockly/media/',
            renderer: 'zelos',
            theme: DarkTheme,
            grid:
                {spacing: 15,
                    length: 3,
                    colour: '#333',
                    snap: true},
            trashcan: true,
            zoom: {
                controls: true,
                wheel: true,
            }
        });
        workspaceInitialized = true;
        workspaceId = ws.id;
        const workspaceSearch = new WorkspaceSearch(ws);
        workspaceSearch.init();

        if (onWorkspaceChange) {
            ws.addChangeListener((event) => {
                if (
                    event.type === Blockly.Events.BLOCK_CREATE ||
                    event.type === Blockly.Events.BLOCK_DELETE ||
                    event.type === Blockly.Events.BLOCK_MOVE ||
                    event.type === Blockly.Events.BLOCK_CHANGE
                ) {
                    onWorkspaceChange();
                }
            });
        }

        ws.addChangeListener(Blockly.Events.disableOrphans);
        labelToolbox(ws);
        setScreenReaderMode(true);
        Blockly.ShortcutItems.registerNavigationShortcuts();

        // load(ws);
    }

    return Blockly.common.getWorkspaceById(workspaceId) as WorkspaceSvg
}

export function toggleShortcutDialog() {
    const shortcutDialog = document.getElementsByClassName('shortcut-modal')[0] as HTMLDialogElement;
    if (shortcutDialog) {
        shortcutDialog.showModal();
    }
}

// from Blockly: use Blockly toast to indicate screenreader mode is on or off
export function showScreenreaderModeHint(
    workspace: WorkspaceSvg,
    enabled: boolean,
) {
    Blockly.Toast.show(workspace, {
        message: (enabled
                ? Blockly.Msg['SCREENREADER_MODE_ENABLED']
                : Blockly.Msg['SCREENREADER_MODE_DISABLED']
        ).replace('%1', "Alt + Shift + A"),
        duration: 7,
        id: "screenreaderModeHint",
    });
}

// from Blockly: toggle screenreader mode
export function toggleScreenReaderMode(showHint: boolean = false) {
    const enabled = !Blockly.keyboardNavigationController.getScopeChangeAudioCuesEnabled();
    const ws = Blockly.common.getWorkspaceById(workspaceId) as WorkspaceSvg;

    setScreenReaderMode(enabled, showHint);
    return enabled;
}

// from Blockly: set screenreader mode on or off
export function setScreenReaderMode(enabled: boolean, showHint: boolean = false) {
    Blockly.keyboardNavigationController.setScopeChangeAudioCuesEnabled(enabled);

    const ws = Blockly.common.getWorkspaceById(workspaceId) as WorkspaceSvg;
    ws.getNavigator().setNavigationLoops(!enabled);
    ws.getToolbox()?.getNavigator().setNavigationLoops(!enabled);
    ws
        .getFlyout()
        ?.getWorkspace()
        .getNavigator()
        .setNavigationLoops(!enabled);

    if (showHint) showScreenreaderModeHint(ws, enabled);
}

const toggleScreenreader = Blockly.ShortcutRegistry.registry.getRegistry()[Blockly.ShortcutItems.names.TOGGLE_SCREENREADER];
if (toggleScreenreader) {
    Blockly.ShortcutRegistry.registry.unregister(toggleScreenreader.name);
}

export function updateToolboxMap(ws: WorkspaceSvg, level: number) {
    ws.updateToolbox(toolboxMap[level]);
    labelToolbox(ws);

    return ws;
}

function labelToolbox(ws: WorkspaceSvg) {
    // add toolbox heading to blocklyToolboxCategoryGroup
    const treeEl = ws.getInjectionDiv().querySelector<HTMLElement>('.blocklyToolbox [role="tree"]');
    if (!treeEl) return;

    if (document.getElementById('toolbox-heading')) {
        treeEl.setAttribute('aria-labelledby', 'toolbox-heading');
        treeEl.removeAttribute('aria-label');
    } else {
        treeEl.setAttribute('aria-label', 'Toolbox');
    }

    labelToolboxSearch(ws);
}

const TOOLBOX_SEARCH_HINT = 'You can start typing to search for blocks, use the right arrow key to navigate into the categories, or searched blocks, and up and down arrow keys to navigate through the categories in the toolbox.';

function labelToolboxSearch(ws: WorkspaceSvg) {
    const searchEl = ws.getInjectionDiv().querySelector<HTMLInputElement>('.blocklyToolbox input[type="search"]');
    if (!searchEl) return;

    searchEl.setAttribute('aria-label', 'Search blocks');
    if (document.getElementById('toolbox-search-hint')) {
        searchEl.setAttribute('aria-describedby', 'toolbox-search-hint');
    } else {
        searchEl.setAttribute('aria-description', TOOLBOX_SEARCH_HINT);
    }
}

export function focusBlocklyWorkspace() {
    const ws = Blockly.common.getWorkspaceById(workspaceId) as WorkspaceSvg;
    const focusManager = Blockly.getFocusManager();
    focusManager.focusNode(ws.getTopBlocks()[0]);
}


export function focusBlocklyToolbox() {
    // const ws = Blockly.common.getWorkspaceById(workspaceId) as WorkspaceSvg;
    // const toolbox = ws.getToolbox();
    // const flyout = ws.getFlyout()?.getWorkspace();
    // if (toolbox && flyout) {
    //     Blockly.getFocusManager().focusTree(flyout);
    // } else {
    //     if (toolbox)
    //     Blockly.getFocusManager().focusTree(toolbox);
    // }
}

function customizeSetVariableAria() {
    const original = Blockly.Blocks['variables_set'];
    if (!original || original.__ariaCustomized) return;

    const originalInit = original.init;
    original.init = function (this: Blockly.Block) {
        originalInit.call(this);
        for (const input of this.inputList) {
            for (const field of input.fieldRow) {
                if (field instanceof Blockly.FieldLabel && field.getText().trim() === 'to') {
                    field.getAriaValue = () => 'to equal';
                }
            }
        }
    };
    original.__ariaCustomized = true;
}

function addBlocks() {
    customizeSetVariableAria();
    installColourBlocks({
        javascript: javascriptGenerator,
    });
    Blockly.common.defineBlocks(farmBlocks);
    Object.assign(javascriptGenerator.forBlock, forBlock);
    Object.assign(javascriptGenerator.forBlock, ariaBlock);
}