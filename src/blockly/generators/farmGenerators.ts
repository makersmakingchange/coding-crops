/**
 * @license
 * Copyright 2026 Neil Squire Society - Makers Making Change
 * SPDX-License-Identifier: Apache-2.0
 */

import {Order} from 'blockly/javascript';
import * as Blockly from 'blockly';

// Export all the code generators for our custom blocks,
// but don't register them with Blockly yet.
// This file has no side effects!
export const forBlock = Object.create(null);

let capturedRow: string | null = null;
let capturedCol: string | null = null;

forBlock['add_text'] = function (
    block: Blockly.Block,
    generator: Blockly.CodeGenerator,
) {
    const text = generator.valueToCode(block, 'TEXT', Order.NONE) || "''";
    const addText = generator.provideFunction_(
        'addText',
        `function ${generator.FUNCTION_NAME_PLACEHOLDER_}(text) {

  // Add text to the output area.
  const outputDiv = document.getElementById('output');
  const textEl = document.createElement('p');
  textEl.innerText = text;
  outputDiv.appendChild(textEl);
}`,
    );
    const code = `${addText}(${text});\n`;
    return code;
};

forBlock['plant'] = function (
    block: Blockly.Block,
    generator: Blockly.CodeGenerator,
) {
    const generatedRow = generator.valueToCode(block, 'ROW', Order.ASSIGNMENT) || '1';
    const generatedCol = generator.valueToCode(block, 'COLUMN', Order.ASSIGNMENT) || '1';

    const row = capturedRow ?? generatedRow;
    const col = capturedCol ?? generatedCol;

    const type = block.getFieldValue('TYPE') || 'Sunflower';

    return `
farmManager.enqueue(
    ((row, col, type) => () => {
        farmManager.plant(row, col, type);
    })(${row}, ${col}, ${JSON.stringify(type)})
);
`;
};

forBlock['water'] = function (
    block: Blockly.Block,
    generator: Blockly.CodeGenerator,
) {
    const generatedRow = generator.valueToCode(block, 'ROW', Order.ASSIGNMENT) || '1';
    const generatedCol = generator.valueToCode(block, 'COLUMN', Order.ASSIGNMENT) || '1';

    const row = capturedRow ?? generatedRow;
    const col = capturedCol ?? generatedCol;

    return `
farmManager.enqueue(
    ((row, col) => () => {
        farmManager.water(row, col);
    })(${row}, ${col})
);
`;
};

forBlock['harvest'] = function (
    block: Blockly.Block,
    generator: Blockly.CodeGenerator,
) {
    const generatedRow = generator.valueToCode(block, 'ROW', Order.ASSIGNMENT) || '1';
    const generatedCol = generator.valueToCode(block, 'COLUMN', Order.ASSIGNMENT) || '1';

    const row = capturedRow ?? generatedRow;
    const col = capturedCol ?? generatedCol;


    return `
farmManager.enqueue(
    ((row, col) => () => {
        farmManager.harvest(row, col);
    })(${row}, ${col})
);
`;
};

forBlock['next_day'] = function () {
    return `farmManager.enqueueNextDay();\n`;
};

forBlock['begin_farm'] = function (
    block: Blockly.Block,
    generator: Blockly.CodeGenerator,
) {
    const statements = generator.statementToCode(block, 'STATEMENTS');
    return `${statements}`;
};

forBlock['check_tile_state'] = function (
    block: Blockly.Block,
    generator: Blockly.CodeGenerator,
) {
    const row = generator.valueToCode(block, 'ROW', Order.NONE) || 1;
    const col = generator.valueToCode(block, 'COLUMN', Order.NONE) || 1;

    const state = block.getFieldValue('STATE');

    const code = `farmManager.checkTileState(${row}, ${col}, "${state}")`;

    return [code, Order.FUNCTION_CALL];
};
//
// forBlock['if_tile_state'] = function (
//     block: Blockly.Block,
//     generator: Blockly.CodeGenerator,
// ) {
//     const row =
//         generator.valueToCode(block, 'ROW', Order.NONE) || '1';
//
//     const col =
//         generator.valueToCode(block, 'COLUMN', Order.NONE) || '1';
//
//     const state =
//         block.getFieldValue('STATE') || 'EMPTY';
//
//     const doBranch =
//         generator.statementToCode(block, 'DO') || '';
//
//     const elseBranch =
//         generator.statementToCode(block, 'ELSE') || '';
//
//     let code =
//         `(function(row, col) {\n` +
//         `    farmManager.enqueueIf(\n` +
//         `        () => farmManager.checkTileState(row, col, "${state}"),\n` +
//         `        () => {\n` +
//         `${doBranch}` +
//         `        }`;
//
//     if (elseBranch) {
//         code +=
//             `,\n` +
//             `        () => {\n` +
//             `${elseBranch}` +
//             `        }`;
//     }
//
//     code +=
//         `\n` +
//         `    );\n` +
//         `})(${row}, ${col});\n`;
//
//     return code;
// };
forBlock['if_tile_state'] = function (
    block: Blockly.Block,
    generator: Blockly.CodeGenerator,
) {
    const row =
        generator.valueToCode(block, 'ROW', Order.NONE) || '1';

    const col =
        generator.valueToCode(block, 'COLUMN', Order.NONE) || '1';

    const state =
        block.getFieldValue('STATE') || 'EMPTY';

    const previousRow = capturedRow;
    const previousCol = capturedCol;

    capturedRow = 'row';
    capturedCol = 'col';

    const doBranch =
        generator.statementToCode(block, 'DO') || '';

    const elseBranch =
        generator.statementToCode(block, 'ELSE') || '';

    capturedRow = previousRow;
    capturedCol = previousCol;

    let code =
        `(function(row, col) {
  farmManager.enqueueIf(
    () => farmManager.checkTileState(row, col, ${JSON.stringify(state)}),
    () => {
${doBranch}    }`;

    if (elseBranch) {
        code += `,
    () => {
${elseBranch}    }`;
    }

    code += `
  );
})(${row}, ${col});
`;

    return code;
};