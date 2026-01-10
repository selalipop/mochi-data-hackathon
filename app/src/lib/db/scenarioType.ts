import type { scenarioTypeEnum } from "./schema";

export type ScenarioType = (typeof scenarioTypeEnum.enumValues)[number];
