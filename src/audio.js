
import * as THREE from 'three';

export function createAudioSystem(camera) {
  const listener = new THREE.AudioListener();
  camera.add(listener);

  const loader = new THREE.AudioLoader();
  const base = import.meta.env.BASE_URL; // 自动适配本地/GitHub Pages 路径
    const sounds = {
    H: {
      audio: new THREE.Audio(listener),
      url: `${base}audio/whitenoise.MP3`,
      volume: 0.08
    },
    A: {
      audio: new THREE.Audio(listener),
      url: `${base}audio/embroiderysound.MP3`,
      volume: 0.65
    },
    B: {
      audio: new THREE.Audio(listener),
      url: `${base}audio/flowingwatersound.MP3`,
      volume: 0.65
    },
    C: {
      wind: new THREE.Audio(listener),
      bell: new THREE.Audio(listener),
      windUrl: `${base}audio/Windsound.MP3`,
      bellUrl: `${base}audio/windbell.MP3`,
      windVolume: 0.35,
      bellVolume: 0.20
    }
  };

  let unlocked = false;

  function loadSound(audio, url) {
    loader.load(
      url,
      (buffer) => {
        audio.setBuffer(buffer);
        audio.setLoop(true);
        audio.setVolume(0);
      },
      undefined,
      (error) => {
        console.error(`音频加载失败：${url}`, error);
      }
    );
  }

  loadSound(sounds.H.audio, sounds.H.url);
  loadSound(sounds.A.audio, sounds.A.url);
  loadSound(sounds.B.audio, sounds.B.url);
  loadSound(sounds.C.wind, sounds.C.windUrl);
  loadSound(sounds.C.bell, sounds.C.bellUrl);

  // 用户点击进入展馆后，启动音频环境
  function unlock() {
    if (unlocked) return;

    listener.context.resume().then(() => {
      unlocked = true;
    }).catch((error) => {
      console.error('音频启动失败：', error);
    });
  }

  // 音量渐入、渐出
  function fadeSound(audio, targetVolume, delta) {
    if (!audio.buffer) return;

    if (targetVolume > 0 && !audio.isPlaying) {
      audio.play();
    }

    const currentVolume = audio.getVolume();

    const nextVolume = THREE.MathUtils.damp(
      currentVolume,
      targetVolume,
      2.5,
      delta
    );

    audio.setVolume(nextVolume);

    if (
      targetVolume === 0 &&
      nextVolume < 0.005 &&
      audio.isPlaying
    ) {
      audio.stop();
      audio.setVolume(0);
    }
  }

  function update(position, delta) {
    if (!unlocked) return;
    // Hall：全程保持极轻的空间底噪
fadeSound(sounds.H.audio, sounds.H.volume, delta);

    const x = position.x;
    const z = position.z;

    // Room A：数字刺绣
    const inA =
      x >= -17 && x <= -10 &&
      z >= -5 && z <= 5;

    // Room B：水流装置
    const inB =
      x >= 10 && x <= 17 &&
      z >= -5 && z <= 5;

    // Room C：风之钢管
    const inC =
      x >= -5 && x <= 5 &&
      z >= -15.25 && z <= -8.25;

    fadeSound(
      sounds.A.audio,
      inA ? sounds.A.volume : 0,
      delta
    );

    fadeSound(
      sounds.B.audio,
      inB ? sounds.B.volume : 0,
      delta
    );

    fadeSound(
      sounds.C.wind,
      inC ? sounds.C.windVolume : 0,
      delta
    );

    fadeSound(
      sounds.C.bell,
      inC ? sounds.C.bellVolume : 0,
      delta
    );
  }

  return {
    unlock,
    update
  };
}
