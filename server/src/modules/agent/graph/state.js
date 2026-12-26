import { Annotation } from "@langchain/langgraph";

export const AgentState = Annotation.Root({
  prompt: Annotation({
    reducer: (_, next) => next,
    default: () => "",
  }),
  conversationId: Annotation({
    reducer: (_, next) => next,
    default: () => "",
  }),
  userId: Annotation({
    reducer: (_, next) => next,
    default: () => "",
  }),
  agent: Annotation({
    reducer: (_, next) => next,
    default: () => "auto",
  }),
  selectedAgent: Annotation({
    reducer: (_, next) => next,
    default: () => "auto",
  }),
  tone: Annotation({
    reducer: (_, next) => next,
    default: () => "friendly",
  }),
  replyLanguage: Annotation({
    reducer: (_, next) => next,
    default: () => "auto",
  }),
  modelUsed: Annotation({
    reducer: (_, next) => next,
    default: () => "",
  }),
  memoryCount: Annotation({
    reducer: (_, next) => next,
    default: () => 0,
  }),
  aiResponse: Annotation({
    reducer: (_, next) => next,
    default: () => "",
  }),
  followUps: Annotation({
    reducer: (_, next) => next,
    default: () => [],
  }),
  searchResults: Annotation({
    reducer: (_, next) => next,
    default: () => "",
  }),
  sources: Annotation({
    reducer: (_, next) => next,
    default: () => [],
  }),
  images: Annotation({
    reducer: (_, next) => next,
    default: () => [],
  }),
  artifact: Annotation({
    reducer: (_, next) => next,
    default: () => null,
  }),
  fileDownload: Annotation({
    reducer: (_, next) => next,
    default: () => null,
  }),
  activeDocs: Annotation({
    reducer: (_, next) => next,
    default: () => [],
  }),
  ragSources: Annotation({
    reducer: (_, next) => next,
    default: () => [],
  }),
  isStub: Annotation({
    reducer: (_, next) => next,
    default: () => false,
  }),
});
