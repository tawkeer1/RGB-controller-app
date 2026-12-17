declare module "react-native-audio-record" {
  const AudioRecord: { init(options: object): void; on(event: "data", callback: (base64: string) => void): void; start(): void; stop(): void };
  export default AudioRecord;
}
