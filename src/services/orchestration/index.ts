/**
 * ORCHESTRATION SERVICE — The multi-agent workflow decision-making brain.
 *
 * This directory contains the explicit agent actions (runAgentAction), the single
 * stage generation path (generateStage) and the persister.
 */

export * from './agentDispatcher';
export * from './outputPersister';
export * from './contextBuilder';
export * from './stageGeneration';
