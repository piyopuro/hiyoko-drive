class SoundManager {
  constructor() {
    this.audioContext = null;
    this.buffers = {};
    this.arrayBuffers = {};
    this.loadingPromises = {};
  }

  getAudioContext() {
    if (!this.audioContext) {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

      if (!AudioContextClass) {
        throw new Error("Web Audio APIが利用できません");
      }

      this.audioContext = new AudioContextClass();
    }

    return this.audioContext;
  }


  async load(name, url) {

    // すでにデコード済みなら終了
    if (this.buffers[name]) {
      return;
    }

    const loadingPromise = async () => {

      // 音声ファイル取得
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`音声ファイルの読み込みに失敗しました: ${url}`);
      }

      this.arrayBuffers[name] = await response.arrayBuffer();

      // 取得したらすぐデコード
      await this.decode(name);
    };

    this.loadingPromises[name] = loadingPromise();

    try {
      await this.loadingPromises[name];

    } finally {
      delete this.loadingPromises[name];
    }
  }


  async decode(name) {
    if (this.buffers[name]) {
      return;
    }

    const arrayBuffer = this.arrayBuffers[name];

    if (!arrayBuffer) {
      return;
    }

    const audioContext = this.getAudioContext();

    this.buffers[name] = await audioContext.decodeAudioData(
      arrayBuffer.slice(0)
    );

    delete this.arrayBuffers[name];
  }

  async resume(onProgress = () => { }) {

    const audioContext = this.getAudioContext();

    onProgress(
      `AUDIO STATE: ${audioContext.state}`
    );

    // すでに再生可能なら何もしない
    if (audioContext.state === "running") {
      onProgress("A: ALREADY RUNNING");
      return;
    }

    // AudioContext再開
    onProgress("A: RESUME START");

    try {

      await audioContext.resume();

      onProgress(
        `A: RESUME DONE / ${audioContext.state}`
      );

    } catch (error) {

      onProgress(
        `A: RESUME ERROR / ${error.name}`
      );

      throw error;
    }
  }

  play(name) {

    const audioBuffer = this.buffers[name];

    // 音声が未準備
    if (!audioBuffer) {

      if (import.meta.env.DEV) {
        console.warn(
          `[SoundManager] 音声未準備: ${name}`
        );
      }

      return false;
    }

    // AudioContextの状態確認
    const audioContext = this.audioContext;

    if (
      !audioContext ||
      audioContext.state !== "running"
    ) {

      if (import.meta.env.DEV) {
        console.warn(
          `[SoundManager] 再生不可: ${name}`,
          audioContext?.state ?? "no context"
        );
      }

      return false;
    }

    // 再生処理
    try {

      const source =
        audioContext.createBufferSource();

      source.buffer = audioBuffer;
      source.connect(audioContext.destination);

      // 再生終了後に接続を解除
      source.onended = () => {
        source.disconnect();
      };

      source.start();

      return true;

    } catch (error) {

      if (import.meta.env.DEV) {
        console.warn(
          `[SoundManager] 再生エラー: ${name}`,
          error
        );
      }

      return false;
    }
  }
}

export default SoundManager;