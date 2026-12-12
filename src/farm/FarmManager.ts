/**
 * @license
 * Copyright 2026 Neil Squire Society - Makers Making Change
 * SPDX-License-Identifier: Apache-2.0
 */

import {CropType, GrowthStage, Tile, TileState} from "./Tile";
import FarmA11y from '../accessibility/FarmA11y';
import {FarmEvents} from "./FarmEvents";
import A11yAnnouncer from "../accessibility/A11yAnnouncer";
import AudioManager, {SoundEffect} from "../audio/AudioManager";

interface CropSummary {
    seedling: number;
    growing: number;
    mature: number;
}

export class FarmManager {
    private day: number;
    private harvestCount: number = 0;
    private harvestedByCrop: Map<CropType, number> = new Map();

    private gridSize: number;
    private grid: Tile[][];
    private listeners: (() => void)[] = [];

    private actionQueue: (() => void)[] = [];
    private processingQueue = false;

    private generatedCode: string | null = null;
    private isPausedAtNextDay: boolean = false;

    constructor() {
        this.day = 1;
        this.isPausedAtNextDay = false;
        this.harvestCount = 0;
        this.gridSize = 3;
        this.grid = this.initializeGrid();
    }

    reset(): void {
        this.day = 1;
        this.harvestCount = 0;
        this.harvestedByCrop.clear();
        this.grid = this.initializeGrid();
        this.generatedCode = null;
        this.processingQueue = false;
        this.isPausedAtNextDay = false;
        this.actionQueue = [];
        this.notify();
    }

    resetActionQueue() {
        this.actionQueue = [];
    }

    private log(message: string, type: "info" | "warning" = "info") {
        FarmEvents.dispatch.update({ message, type });
    }

    hasActions = () => this.actionQueue.length > 0;

    subscribe(listener: () => void) {
        this.listeners.push(listener);
        return () => {
            this.listeners = this.listeners.filter(fn => fn !== listener);
        };
    }

    private notify() {
        this.listeners.forEach(fn => fn());
    }

    initializeGrid(): Tile[][] {
        const grid: Tile[][] = [];
        for (let i = 0; i < this.gridSize; i++) {
            const row = [];
            for (let j = 0; j < this.gridSize; j++) {
                row.push(new Tile());
            }
            grid.push(row);
        }
        return grid;
    }

    getTileState(): TileState[][] {
        return this.grid.map(row =>
            row.map(tile => ({...tile.getTileState()}))
        );
    }

    private getCropSummary(): Map<CropType, CropSummary> {
        let summary: Map<CropType, CropSummary> = new Map();
        for (const row of this.grid) {
            for (const tile of row) {
                const state = tile.getTileState();

                if (state.type === null) {
                    continue;
                }

                if (!summary.has(state.type)) {
                    summary.set(state.type, {
                        seedling: 0,
                        growing: 0,
                        mature: 0,
                    });
                }

                const crop = summary.get(state.type)!;

                switch (state.growthStage) {
                    case GrowthStage.SEEDLING:
                        crop.seedling++;
                        break;

                    case GrowthStage.GROWING:
                        crop.growing++;
                        break;

                    case GrowthStage.MATURE:
                        crop.mature++;
                        break;
                }
            }
        }

        return summary;
    }

    checkTileState(row: number, col: number, state: string): boolean {
        const r = row - 1;
        const c = col - 1;

        if (!this.isValidCoordinate(r, c)) {
            this.log(`Invalid coordinates. ${row},${col}`, "warning");
            return false;
        }

        const tile: TileState = this.grid[r][c].getTileState();
        if (state == "WATERED") {
            return tile.watered;
        } else if (state == "NOT EMPTY") {
            return tile.growthStage != GrowthStage.EMPTY;
        }
        return (tile.growthStage == GrowthStage[state as keyof typeof GrowthStage]);
    }

    getDay(): number { return this.day; }
    getCropsHarvested(): number { return this.harvestCount; }
    getHarvestedByCrop(): Record<CropType, number> {
        return {
            [CropType.Sunflower]: this.harvestedByCrop.get(CropType.Sunflower) ?? 0,
            [CropType.Corn]: this.harvestedByCrop.get(CropType.Corn) ?? 0,
            [CropType.Pumpkin]: this.harvestedByCrop.get(CropType.Pumpkin) ?? 0,
        };
    }

    public getCropEmoji(type: CropType): string {
        switch (type) {
            case CropType.Sunflower:
                return "🌻";
            case CropType.Corn:
                return "🌽";
            case CropType.Pumpkin:
                return "🎃";
        }
    }

    plant(row: number, col: number, type: string): boolean {
        const r = row - 1;
        const c = col - 1;

        if (!this.isValidCoordinate(r, c)) {
            this.log(`Unable to plant on invalid tile ${row},${col}`, "warning");
            return false;
        }

        const tile = this.grid[r][c];

        if (!tile.plant(CropType[type as keyof typeof CropType])) {
            this.log(`Cannot plant. Tile ${row},${col} already has a plant!`, "warning");
            return false;
        }

        this.log(`Planted a ${(type as keyof typeof CropType).toLowerCase()} at row ${row}, column ${col}.`);
        AudioManager.play(SoundEffect.Plant);
        this.notify();
        return true;
    }

    harvest(row: number, col: number): boolean {
        const r = row - 1;
        const c = col - 1;

        if (!this.isValidCoordinate(r, c)) {
            this.log(`Unable to harvest invalid tile at ${row}, ${col}.`, "warning");
            return false;
        }

        const tile = this.grid[r][c];
        const cropType = tile.getTileState().type;

        if (!tile.harvest()) {
            this.log(`Cannot harvest. Tile at ${row},${col} is empty or not mature.`, "warning");
            return false;
        }

        this.harvestCount++;

        if (cropType !== null) {
            const currentCount = this.harvestedByCrop.get(cropType) || 0;
            this.harvestedByCrop.set(cropType, currentCount + 1);
        }

        this.log(`Harvested a ${CropType[cropType!].toLowerCase()} at ${row},${col}`);

        AudioManager.play(SoundEffect.Harvest);
        this.notify();
        return true;
    }


    water(row: number, col: number): boolean {
        const r = row - 1;
        const c = col - 1;

        if (!this.isValidCoordinate(r, c)) {
            this.log(`Unable to water invalid tile ${row},${col}.`, "warning");
            return false;
        }

        const tile = this.grid[r][c];
        if (!tile.water()) {
            this.log(`Cannot water. Tile at ${row},${col} is empty.`, "warning");
            return false;
        }

        this.log(`Watered tile at row ${row}, column ${col}.`);
        AudioManager.play(SoundEffect.Water);
        this.notify();
        return true;
    }


    nextDay() {
        this.day++;
        this.log(`Day ${this.day} begins.`);

        for (const row of this.grid) {
            for (const tile of row) {
                tile.nextDay();
            }
        }

        this.notify();
    }

    isValidCoordinate(row: number, col: number): boolean {
        return row >= 0 && row < this.gridSize && col >= 0 && col < this.gridSize;
    }

    enqueue(action: (() => void) & { isNextDay?: boolean }) {
        this.actionQueue.push(action);
    }

    // Enqueue a function that will run the next day
    enqueueNextDay() {
        const nextDayFn = (() => this.nextDay()) as (() => void) & { isNextDay?: boolean };
        nextDayFn.isNextDay = true;
        this.enqueue(nextDayFn);
    }

    insertActions(actions: (() => void)[]) {
        this.actionQueue.unshift(...actions);
    }

    // Enqueue the if condition
    // enqueueIf(
    //     condition: () => boolean,
    //     actions: (() => void)[]
    // ) {
    //     this.enqueue(() => {
    //         if (condition()) {
    //             this.insertActions(actions);
    //         }
    //     });
    // }

    enqueueIf(
        condition: () => boolean,
        buildActions: () => void,
        buildElseActions?: () => void
    ) {
        this.enqueue(() => {
            const parentQueue = this.actionQueue;
            this.actionQueue = [];

            try {
                if (condition()) {
                    buildActions();
                } else {
                    buildElseActions?.();
                }

                const branchActions = this.actionQueue;

                this.actionQueue = parentQueue;
                this.insertActions(branchActions);
            } catch (error) {
                this.actionQueue = parentQueue;
                throw error;
            }
        });
    }

    private async processQueue() {
        if (this.processingQueue) return;  // Prevent concurrent queue processing
        this.processingQueue = true;

        while (this.actionQueue.length > 0) {
            const action = this.actionQueue.shift()!;

            if ((action as any).isNextDay) FarmEvents.dispatch.endDay();
            action();

            // Wait for one frame to allow React to re-render before continuing
            await new Promise(r => setTimeout(r, 300));
        }
        FarmEvents.dispatch.endDay();
        A11yAnnouncer.announce(`Farm updated. Day ${this.day} complete. ${FarmA11y.getHarvestSummary(this.getHarvestedByCrop())}`, 0);

        this.processingQueue = false;
    }

    // Store generated code
    storeGeneratedCode(code: string) {
        this.generatedCode = code;
    }

    // Execute the generated code actions
    executeGeneratedCode() {
        if (!this.generatedCode) return;

        const farmManager = this;
        new Function("farmManager", this.generatedCode)(farmManager);
    }

    // Run all blocks in the workspace
    async runAllDays() {
        if (!this.generatedCode) return;

        try {

            this.executeGeneratedCode();

            // Execute all actions in the queue
            await this.processQueue();

        } catch (err) {
            console.error("Error running all days:", err);
            FarmEvents.dispatch.error(String(err));
        }
    }

    // Run up to the block/action before Next Day until the next click
    async runDay() {
        if (this.actionQueue.length === 0) {
            this.isPausedAtNextDay = false;
            return;
        }

        try {
            while (this.actionQueue.length > 0) {
                const action = this.actionQueue[0]!;

                if ((action as any).isNextDay) {
                    if (!this.isPausedAtNextDay) {
                        A11yAnnouncer.announce(`Running Day ${this.day}.`, 0);
                        FarmEvents.dispatch.endDay();
                        this.isPausedAtNextDay = true;
                        return;
                    } else {
                        this.actionQueue.shift()!();
                        await new Promise(r => setTimeout(r, 300));
                        this.isPausedAtNextDay = false;
                    }
                } else {
                    this.actionQueue.shift()!();
                    await new Promise(r => setTimeout(r, 300));
                }
            }
            A11yAnnouncer.announce(`Running Day ${this.day}.`, 0);
            FarmEvents.dispatch.endDay();
        } catch (err) {
            FarmEvents.dispatch.error(String(err));
        }
    }
}