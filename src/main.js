import './style.css';
import { createScene } from './scene.js';

const container = document.querySelector('#museum');

// 拿到 scene.js 暴露的进入方法
const { enterMuseum } = createScene(container);

// 把滚动首页最后的"进入展馆"按钮接到真正的 3D 进入逻辑
const enterBtn = document.getElementById('enterBtn');
const intro = document.getElementById('intro');

const flowWrap = document.getElementById('flow-wrap');
const scrim = document.getElementById('scrim');
const mobileNote = document.getElementById('mobileNote');

// 检测是否为手机/平板（不支持 PointerLock 的触摸设备）
function isMobileDevice() {
  const touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  const noPointerLock = !('requestPointerLock' in document.body);
  const smallScreen = window.matchMedia('(max-width: 1024px)').matches;
  return (touch && smallScreen) || noPointerLock;
}

if (enterBtn) {
  if (isMobileDevice()) {
    // 📱 手机端：改文案、禁用点击、显示小字
    enterBtn.textContent = '完整漫游，请移步电脑端';
    enterBtn.classList.add('disabled');
    if (mobileNote) mobileNote.classList.add('show-note');
    enterBtn.addEventListener('click', (e) => e.preventDefault()); // 点了也不进
  } else {
    // 💻 电脑端：正常进入
    enterBtn.addEventListener('click', () => {
      enterMuseum();
      document.body.classList.add('in-museum');
      if (intro) intro.classList.add('hidden');
      if (flowWrap) flowWrap.classList.add('hidden');
      if (scrim) scrim.classList.add('hidden');
    });
  }
}