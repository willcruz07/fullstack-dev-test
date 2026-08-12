export interface GenerateMessagesRequest {
  occasion: string;
  relationship: string;
}

export interface GenerateMessagesResponse {
  messages: string[];
}
