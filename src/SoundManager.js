class SoundManager {
  constructor() {
    this.audioContext = null;
    this.buffers = {};
    this.arrayBuffers = {};
    this.loadingPromises = {};

    // 音声再開処理
    this.resumePromise = null;

    // 再生待ちキュー
    this.pendingSounds = [];

    // 再生待ちの上限
    this.maxPendingSounds = 12;
    this.pendingSoundTimeout = 1200;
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

  resume(onProgress = () => { }) {

    const audioContext = this.getAudioContext();

    onProgress(`AUDIO STATE: ${audioContext.state}`);

    // すでに再開処理中なら共有
    if (this.resumePromise) {
      return this.resumePromise;
    }

    // すでに再生可能
    if (audioContext.state === "running") {
      onProgress("A: ALREADY RUNNING");
      return Promise.resolve();
    }

    onProgress("A: RESUME START");

    // 再開処理
    const resumePromise = (async () => {

      try {

        await audioContext.resume();

        if (audioContext.state !== "running") {
          throw new Error(
            `AudioContext is ${audioContext.state}`
          );
        }

        onProgress("A: RESUME DONE");

        // 保存していた音声を再生
        this.flushPendingSounds();

      } catch (error) {

        // 再開できなかった音声は破棄
        this.pendingSounds = [];

        onProgress(`A: RESUME ERROR / ${error.name}`);

        throw error;

      } finally {

        this.resumePromise = null;

      }

    })();

    this.resumePromise = resumePromise;

    return resumePromise;
  }


  play(name) {

    const audioBuffer = this.buffers[name];

    // 音声未準備
    if (!audioBuffer) {

      if (import.meta.env.DEV) {
        console.warn(
          `[SoundManager] 音声未準備: ${name}`
        );
      }

      return false;
    }

    const audioContext = this.audioContext;

    // AudioContextがない
    if (!audioContext) {
      return false;
    }

    // 再開処理中なら一時保存
    if (audioContext.state !== "running") {

      if (this.resumePromise) {

        // キューが満杯なら古いものから破棄
        if (
          this.pendingSounds.length >=
          this.maxPendingSounds
        ) {
          this.pendingSounds.shift();
        }

        this.pendingSounds.push({
          name,
          requestedAt: performance.now(),
        });

        return false;
      }

      // 再開処理がない場合は再生しない
      return false;
    }

    return this.startBuffer(audioBuffer, name);
  }

  startBuffer(audioBuffer, name) {

    const audioContext = this.audioContext;

    if (
      !audioContext ||
      audioContext.state !== "running"
    ) {
      return false;
    }

    try {

      const source =
        audioContext.createBufferSource();

      source.buffer = audioBuffer;
      source.connect(audioContext.destination);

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
  
  flushPendingSounds() {

    const now = performance.now();

    const pending = this.pendingSounds;

    // キューを空にする
    this.pendingSounds = [];

    let played = 0;
    let expired = 0;

    for (const item of pending) {

      // 古い再生要求は破棄
      if (
        now - item.requestedAt >
        this.pendingSoundTimeout
      ) {
        expired++;
        continue;
      }

      const audioBuffer = this.buffers[item.name];

      if (!audioBuffer) {
        continue;
      }

      if (this.startBuffer(audioBuffer, item.name)) {
        played++;
      }
    }

    if (import.meta.env.DEV && pending.length > 0) {
      console.info(
        `[SoundManager] 再生待ち処理: ${played}件再生 / ${expired}件期限切れ`
      );
    }
  }
}

export default SoundManager;