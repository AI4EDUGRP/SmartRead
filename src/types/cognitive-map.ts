// Shared cognitive-map types. The original types module was type-only, so it never reached the
// build output; these are reconstructed from how the agents and API routes use the data.

/** A topic node as the app uses it (CognitiveMap.nodes). */
export interface TopicNode {
  id: string;
  name: string;
  description?: string | null;
  importance: number; // 0-1
  masteryScore: number; // 0-1
}

/** A directed relation between two topics (CognitiveMap.edges). */
export interface TopicEdge {
  source: string;
  target: string;
  weight: number; // 0-1
  type: string; // prerequisite | related | subtopic
}

export interface CognitiveMap {
  nodes: TopicNode[];
  edges: TopicEdge[];
  paperId: string;
  userId: string;
  lastUpdated: Date | string;
}

/** A topic as extracted from the paper by the LLM, before it has a database id. */
export interface TopicFromPaper {
  id: string;
  name: string;
  description?: string;
  importance: number;
}

/** A relation as extracted from the paper, referring to TopicFromPaper ids. */
export interface RelationFromPaper {
  sourceId: string;
  targetId: string;
  weight: number;
  type: string;
}

export interface TopicsAndRelations {
  topics: TopicFromPaper[];
  relations: RelationFromPaper[];
}

/** The LLM's assessment of how well an answer covers one topic. */
export interface TopicAssessmentResult {
  topicId: string;
  accuracy: number;
  depth: number;
  comprehensiveness: number;
  logicalCoherence: number;
}

/** A follow-up question produced by the question generation agent. */
export interface RecommendedQuestion {
  question: string;
  type: string; // expansion | connection | application | ...
  relatedTopics: string[];
  difficulty: number;
  rationale: string;
}
