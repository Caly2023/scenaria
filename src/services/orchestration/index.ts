/**
 * ORCHESTRATION SERVICE — The multi-agent workflow decision-making brain.
 *
 * This directory contains the logic for interpreting intents and dispatching
 * tasks to specialized stage agents.
 */

export * from './intentParser';
export * from './agentDispatcher';
export * from './outputPersister';
export * from './contextBuilder';
export * from './stageGeneration';
