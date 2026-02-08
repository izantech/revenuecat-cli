export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ParameterLocation = "path" | "query";

export type ParameterPrimitive = "string" | "integer" | "number" | "boolean" | "object" | "unknown";

export type ResponseMode = "json" | "empty" | "redirect";

export type OperationParameter = {
  name: string;
  location: ParameterLocation;
  required: boolean;
  description?: string;
  primitive: ParameterPrimitive;
  isArray: boolean;
  enumValues?: string[];
};

export type OperationDefinition = {
  operationId: string;
  method: HttpMethod;
  path: string;
  summary?: string;
  tag: string;
  scopes: string[];
  rateLimitDomain?: string;
  releaseStatus?: string;
  supportsExpand: boolean;
  listResponse: boolean;
  hasBody: boolean;
  bodyRequired: boolean;
  responseMode: ResponseMode;
  parameters: OperationParameter[];
};

export type CommandMapEntry = {
  operationId: string;
  segments: string[];
};
