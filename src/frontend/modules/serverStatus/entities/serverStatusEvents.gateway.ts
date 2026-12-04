export interface ServerStatusEventsGateway {
  onStatusChanged(listener: () => void): () => void;
}
