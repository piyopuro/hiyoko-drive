class SoundManager {
  constructor() {
    this.audioContext = null;
    this.buffers = {};
    this.arrayBuffers = {};
    this.loadingPromises = {};

    // 読み込み中の音声URL
    this.loadingUrls = {};
    // 読み込み済みの音声URL
    this.loadedUrls = {};

    // 音声ごとの状態管理
    this.audioStatus = {};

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

      // AudioContextの状態変化を監視
      this.audioContext.addEventListener(
        "statechange",
        () => {

          if (import.meta.env.DEV) {
            console.info(
              `[SoundManager] AudioContext: ${this.audioContext.state}`
            );
          }

          // 再生可能になったら待機音声を処理
          if (this.audioContext.state === "running") {
            this.flushPendingSounds();
          }
        }
      );
    }

    return this.audioContext;
  }


  load(name, url) {

    // すでに読み込み済みの場合
    if (this.buffers[name]) {

      const existingUrl = this.loadedUrls[name];

      // 同じ名前で異なるURLを指定した場合
      if (existingUrl !== url) {

        const error = new Error(
          `[SoundManager] 音声名の重複登録: ${name}\n` +
          `既存: ${existingUrl}\n` +
          `新規: ${url}`
        );

        if (import.meta.env.DEV) {
          console.error(error);
        }

        return Promise.reject(error);
      }

      // 同じ音声なら再読み込み不要
      return Promise.resolve(this.buffers[name]);
    }


    // すでに読み込み中の場合
    if (this.loadingPromises[name]) {

      const existingUrl = this.loadingUrls[name];

      // 読み込み中のURLと違う場合
      if (existingUrl !== url) {

        const error = new Error(
          `[SoundManager] 読み込み中の音声名が重複: ${name}\n` +
          `既存: ${existingUrl}\n` +
          `新規: ${url}`
        );

        if (import.meta.env.DEV) {
          console.error(error);
        }

        return Promise.reject(error);
      }

      // 同じ音声なら既存のPromiseを共有
      return this.loadingPromises[name];
    }


    // 新しい読み込み開始
    this.loadingUrls[name] = url;

    // 状態を読み込み中にする
    this.audioStatus[name] = {
      name,
      url,
      status: "loading",
      error: null,
    };

    let loadingPromise;

    loadingPromise = (async () => {

      try {

        // 音声ファイル取得
        const response = await fetch(url);

        if (!response.ok) {
          throw new Error(
            `音声ファイルの読み込みに失敗: ${url}`
          );
        }

        this.arrayBuffers[name] =
          await response.arrayBuffer();

        // デコード
        await this.decode(name);

        // 読み込み成功したURLを記録
        this.loadedUrls[name] = url;

        this.audioStatus[name] = {
          name,
          url,
          status: "ready",
          error: null,
        };

        if (import.meta.env.DEV) {
          console.log(
            `[SoundManager] 読み込み完了: ${name}`
          );
        }

        return this.buffers[name];

      } catch (error) {

        if (import.meta.env.DEV) {
          console.error(
            `[SoundManager] 読み込み失敗: ${name}`,
            error
          );
        }

        throw error;

      } finally {

        // 一時データを削除
        delete this.arrayBuffers[name];

        // 自分のPromiseだけを削除
        if (
          this.loadingPromises[name] === loadingPromise
        ) {
          delete this.loadingPromises[name];
        }

        delete this.loadingUrls[name];
      }

    })();

    this.loadingPromises[name] = loadingPromise;

    return loadingPromise;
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

    onProgress(
      `AUDIO STATE: ${audioContext.state}`
    );

    // すでに再生可能なら終了
    if (audioContext.state === "running") {
      onProgress("A: ALREADY RUNNING");
      this.flushPendingSounds();
      return Promise.resolve(true);
    }

    if (audioContext.state === "closed") {
      onProgress("A: CONTEXT CLOSED");
      return Promise.resolve(false);
    }

    onProgress("A: RESUME REQUEST");

    // ここは非同期関数に包まず、
    // ユーザー操作中に直接呼び出す
    try {

      const resumePromise = audioContext.resume();

      return resumePromise.then(() => {

        onProgress(
          `A: RESUME DONE / ${audioContext.state}`
        );

        if (audioContext.state === "running") {
          this.flushPendingSounds();
          return true;
        }

        return false;

      }).catch((error) => {

        onProgress(
          `A: RESUME ERROR / ${error.name}`
        );

        if (import.meta.env.DEV) {
          console.warn(
            "[SoundManager] AudioContext再開失敗",
            error
          );
        }

        return false;
      });

    } catch (error) {

      onProgress(
        `A: RESUME ERROR / ${error.name}`
      );

      return Promise.resolve(false);
    }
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
  
  // 音声の健康状態を取得
  getHealthStatus() {

    const items = Object.values(this.audioStatus);

    const ready = items.filter(
      item => item.status === "ready"
    );

    const loading = items.filter(
      item => item.status === "loading"
    );

    const failed = items.filter(
      item => item.status === "error"
    );

    return {

      audioContext:
        this.audioContext?.state ?? "not-created",

      registered: items.length,

      ready: ready.length,

      loading: loading.length,

      failed: failed.length,

      pendingSounds: this.pendingSounds.length,

      items: items.map(item => ({
        name: item.name,
        status: item.status,
        url: item.url,
        error: item.error,
      })),

    };
  }
}

export default SoundManager;