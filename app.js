(function () {
  'use strict';

  const CF = window.CoverFrames;

  const RATIOS = {
    '3:4': { w: 1080, h: 1440, label: '1080 × 1440' },
    '9:16': { w: 1080, h: 1920, label: '1080 × 1920' },
    '4:3': { w: 1920, h: 1440, label: '1920 × 1440' },
    '16:9': { w: 1920, h: 1080, label: '1920 × 1080' },
  };

  const FONT_FAMILIES = {
    sans: '"StudioSans", "Noto Sans SC", "Microsoft YaHei", "PingFang SC", sans-serif',
    serif: '"StudioSerifHeavy", "Source Han Serif SC", "Songti SC", "SimSun", serif',
    system: '"Microsoft YaHei", "PingFang SC", "Heiti SC", sans-serif',
  };

  const STORAGE_KEY = 'douyin_multistyle_wh40k_presets_v5';

  const state = {
    ratio: '3:4',
    format: 'png',
    templateId: 'three_body',
    accentColor: '#B8D8FF',
    textColor: '#F4F8FF',
    highlightColor: '#FFCA64',
    frameBgColor: '#090D18',

    // Minimalist poster copy (1 punchy headline + 1 optional topic/tag)
    mainTitle: '一颗水滴飞入太阳系\n人类舰队瞬间{全军覆没}',
    badgeText: '黑暗森林',

    // Typography
    font: 'serif',
    textEffect: 'glow', // 'outline' | 'comic' | 'glow'
    align: 'center',
    titleSize: 96,
    keywordScale: 1.35,
    titleY: 80,
    textOffsetX: 0,
    textOffsetY: 0,

    // Background artwork
    userImage: null,
    sampleBg: 'eclipse',
    imgScale: 1.0,
    imgX: 0,
    imgY: 0,
    imgBrightness: 100,
    imgContrast: 104,
    topFog: true,
    topFogHeight: 24,
    bottomFog: true,
    fogMode: 'dark', // 'dark' | 'pure' | 'light'
    fogStrength: 88,
    fogHeight: 45,

    // Optional channel avatar/logo
    logoImage: null,
    logoPos: 'tl',
    logoSize: 96,

    // Frame tuning
    padScale: 1.0,
    weightScale: 1.0,
    frameGlow: 0.75,

    // Preview guide
    showSafeGuide: false,
  };

  let lastTextBox = null;
  let dragMode = null;
  let dragStart = { x: 0, y: 0, origX: 0, origY: 0 };
  let hoverOverText = false;
  let toastTimer = null;

  // Offscreen canvases for silky progressive bottom blur / frosted mist
  const blurCanvas = document.createElement('canvas');
  const blurCtx = blurCanvas.getContext('2d');
  const maskCanvas = document.createElement('canvas');
  const maskCtx = maskCanvas.getContext('2d');

  const canvas = document.getElementById('coverCanvas');
  const ctx = canvas.getContext('2d');

  const els = {
    ratioGroup: document.getElementById('ratioGroup'),
    resolutionReadout: document.getElementById('resolutionReadout'),
    formatGroup: document.getElementById('formatGroup'),
    exportBtn: document.getElementById('exportBtn'),
    templateGrid: document.getElementById('templateGrid'),
    activeTemplateName: document.getElementById('activeTemplateName'),
    paletteRow: document.getElementById('paletteRow'),
    customAccentColor: document.getElementById('customAccentColor'),
    savePresetBtn: document.getElementById('savePresetBtn'),
    presetList: document.getElementById('presetList'),
    stageDropzone: document.getElementById('stageDropzone'),
    quickUploadBtn: document.getElementById('quickUploadBtn'),
    cycleSampleBtn: document.getElementById('cycleSampleBtn'),
    fitImageBtn: document.getElementById('fitImageBtn'),
    topFogToggle: document.getElementById('topFogToggle'),
    bottomFogToggle: document.getElementById('bottomFogToggle'),
    safeGuideToggle: document.getElementById('safeGuideToggle'),
    inspectorTabGroup: document.getElementById('inspectorTabGroup'),
    mainTitleInput: document.getElementById('mainTitleInput'),
    highlightSelectionBtn: document.getElementById('highlightSelectionBtn'),
    badgeInput: document.getElementById('badgeInput'),
    textEffectGroup: document.getElementById('textEffectGroup'),
    fontSelect: document.getElementById('fontSelect'),
    alignGroup: document.getElementById('alignGroup'),
    titleSizeRange: document.getElementById('titleSizeRange'),
    titleSizeVal: document.getElementById('titleSizeVal'),
    keywordScaleRange: document.getElementById('keywordScaleRange'),
    keywordScaleVal: document.getElementById('keywordScaleVal'),
    titleYRange: document.getElementById('titleYRange'),
    titleYVal: document.getElementById('titleYVal'),
    textColorInput: document.getElementById('textColorInput'),
    textColorHex: document.getElementById('textColorHex'),
    highlightColorInput: document.getElementById('highlightColorInput'),
    highlightColorHex: document.getElementById('highlightColorHex'),
    resetTextPosBtn: document.getElementById('resetTextPosBtn'),
    imageFileInput: document.getElementById('imageFileInput'),
    uploadTriggerBtn: document.getElementById('uploadTriggerBtn'),
    sampleBgGroup: document.getElementById('sampleBgGroup'),
    imgScaleRange: document.getElementById('imgScaleRange'),
    imgScaleVal: document.getElementById('imgScaleVal'),
    imgBrightnessRange: document.getElementById('imgBrightnessRange'),
    imgBrightnessVal: document.getElementById('imgBrightnessVal'),
    imgContrastRange: document.getElementById('imgContrastRange'),
    imgContrastVal: document.getElementById('imgContrastVal'),
    fogModeGroup: document.getElementById('fogModeGroup'),
    fogStrengthRange: document.getElementById('fogStrengthRange'),
    fogStrengthVal: document.getElementById('fogStrengthVal'),
    topFogHeightRange: document.getElementById('topFogHeightRange'),
    topFogHeightVal: document.getElementById('topFogHeightVal'),
    fogHeightRange: document.getElementById('fogHeightRange'),
    fogHeightVal: document.getElementById('fogHeightVal'),
    logoFileInput: document.getElementById('logoFileInput'),
    uploadLogoBtn: document.getElementById('uploadLogoBtn'),
    clearLogoBtn: document.getElementById('clearLogoBtn'),
    logoPosSelect: document.getElementById('logoPosSelect'),
    logoSizeRange: document.getElementById('logoSizeRange'),
    logoSizeVal: document.getElementById('logoSizeVal'),
    framePaddingRange: document.getElementById('framePaddingRange'),
    framePaddingVal: document.getElementById('framePaddingVal'),
    frameWeightRange: document.getElementById('frameWeightRange'),
    frameWeightVal: document.getElementById('frameWeightVal'),
    frameGlowRange: document.getElementById('frameGlowRange'),
    frameGlowVal: document.getElementById('frameGlowVal'),
    frameBgColorInput: document.getElementById('frameBgColorInput'),
    frameBgColorHex: document.getElementById('frameBgColorHex'),
    resetFrameBtn: document.getElementById('resetFrameBtn'),
    toast: document.getElementById('toast'),
  };

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('show');
    }, 2200);
  }

  function parseRichLine(line) {
    const chars = [];
    let hi = false;
    for (const ch of line) {
      if (ch === '{' || ch === '[') {
        hi = true;
        continue;
      }
      if (ch === '}' || ch === ']') {
        hi = false;
        continue;
      }
      chars.push({ ch, hi });
    }
    return chars;
  }

  function makeFont(px, kind, weight) {
    const fam = FONT_FAMILIES[kind] || FONT_FAMILIES.sans;
    const w = weight || 900;
    return `${w} ${Math.round(px)}px ${fam}`;
  }

  function isLightColor(hex) {
    const clean = (hex || '#FFFFFF').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 135;
  }

  // Draw one rich anime headline line with 3 clean effect modes
  function drawRichLine(targetCtx, chars, anchorX, baseY, basePx, kwScale, align, fontKind, textColor, hiColor, effect, isPolaroidChin) {
    const bigPx = basePx * kwScale;
    const track = basePx * 0.04; // Refined editorial Chinese letter-spacing
    let totalW = 0;
    const items = chars.map((item, i) => {
      const px = item.hi ? bigPx : basePx;
      targetCtx.font = makeFont(px, fontKind);
      const w = targetCtx.measureText(item.ch).width + (i < chars.length - 1 ? track : 0);
      totalW += w;
      return { ch: item.ch, hi: item.hi, px, w };
    });

    let x = anchorX;
    if (align === 'center') x = anchorX - totalW * 0.5;
    else if (align === 'right') x = anchorX - totalW;

    const minX = x;
    const maxX = x + totalW;
    let maxPx = basePx;

    targetCtx.textBaseline = 'alphabetic';
    targetCtx.textAlign = 'left';
    targetCtx.lineJoin = 'round';
    targetCtx.miterLimit = 2;

    const darkStroke = isLightColor(textColor) ? '#151320' : '#FFFFFF';

    for (const item of items) {
      if (item.px > maxPx) maxPx = item.px;
      targetCtx.save();
      targetCtx.font = makeFont(item.px, fontKind);

      // Prepare fill style
      let fillStyle = textColor;
      if (item.hi) {
        const g = targetCtx.createLinearGradient(x, baseY - item.px * 0.88, x, baseY + item.px * 0.1);
        g.addColorStop(0, CF.mixHex(hiColor, '#FFFFFF', 0.45));
        g.addColorStop(0.5, hiColor);
        g.addColorStop(1, CF.mixHex(hiColor, '#7A2444', 0.25));
        fillStyle = g;
      }

      if (isPolaroidChin && !isLightColor(textColor)) {
        // Clean editorial ink on bright warm-ivory photo card bottom
        targetCtx.fillStyle = item.hi ? hiColor : textColor;
        targetCtx.fillText(item.ch, x, baseY);
      } else if (effect === 'comic') {
        // Bold manga hard offset shadow + crisp ink stroke
        const off = Math.max(4, item.px * 0.072);
        targetCtx.fillStyle = '#12101A';
        targetCtx.strokeStyle = '#12101A';
        targetCtx.lineWidth = Math.max(6, item.px * 0.12);
        targetCtx.strokeText(item.ch, x + off, baseY + off);
        targetCtx.fillText(item.ch, x + off, baseY + off);

        // Main stroke + vibrant fill
        targetCtx.strokeStyle = darkStroke;
        targetCtx.lineWidth = Math.max(6, item.px * 0.115);
        targetCtx.strokeText(item.ch, x, baseY);
        targetCtx.fillStyle = fillStyle;
        targetCtx.fillText(item.ch, x, baseY);
      } else if (effect === 'outline') {
        // Crisp anime cover outline + gentle ambient drop shadow
        targetCtx.save();
        targetCtx.shadowColor = 'rgba(12, 10, 24, 0.58)';
        targetCtx.shadowBlur = item.px * 0.18;
        targetCtx.shadowOffsetY = item.px * 0.06;
        targetCtx.strokeStyle = darkStroke;
        targetCtx.lineWidth = Math.max(5, item.px * 0.11);
        targetCtx.strokeText(item.ch, x, baseY);
        targetCtx.restore();

        targetCtx.fillStyle = fillStyle;
        targetCtx.fillText(item.ch, x, baseY);
      } else {
        // Soft luminous anime glow gradient
        targetCtx.shadowColor = item.hi ? CF.rgba(hiColor, 0.7) : 'rgba(10, 8, 22, 0.78)';
        targetCtx.shadowBlur = item.px * 0.28;
        targetCtx.shadowOffsetY = item.px * 0.05;
        targetCtx.fillStyle = fillStyle;
        targetCtx.fillText(item.ch, x, baseY);
      }

      targetCtx.restore();
      x += item.w;
    }

    return { minX, maxX, topY: baseY - maxPx * 0.9, botY: baseY + maxPx * 0.18 };
  }

  // Adaptive Corner Badge / Laurel / Stamp / 5-Star Rating Renderer
  function drawCornerBadge(targetCtx, W, H, unit, tmpl, frameOpts) {
    const text = (state.badgeText || '').trim();
    if (!text) return;

    if (typeof tmpl.drawBadge === 'function') {
      tmpl.drawBadge(targetCtx, W, H, unit, text, frameOpts);
      return;
    }

    const pad = unit * 0.042 * state.padScale;
    const px = Math.round(unit * 0.028);
    targetCtx.save();
    targetCtx.font = makeFont(px, 'sans', 700);
    const tw = targetCtx.measureText(text).width;
    const boxW = tw + px * 1.35;
    const boxH = px * 1.7;

    let bx = W - pad - boxW - unit * 0.036;
    let by = pad + unit * 0.038;
    if (state.templateId === 'film_strip') {
      bx = W - unit * 0.095 * state.padScale - boxW - unit * 0.024;
      by = pad + unit * 0.028;
    } else if (state.templateId === 'magazine_pro') {
      bx = W - pad - boxW - unit * 0.028;
      by = unit * 0.11 * state.padScale + unit * 0.028;
    } else if (state.templateId === 'neon_blade') {
      bx = W - pad - boxW - unit * 0.068;
      by = pad + unit * 0.034;
    }

    if (tmpl.badgeStyle === 'slant') {
      const slant = boxH * 0.24;
      targetCtx.fillStyle = state.accentColor;
      targetCtx.beginPath();
      targetCtx.moveTo(bx + slant, by);
      targetCtx.lineTo(bx + boxW + slant, by);
      targetCtx.lineTo(bx + boxW, by + boxH);
      targetCtx.lineTo(bx, by + boxH);
      targetCtx.closePath();
      targetCtx.fill();

      targetCtx.fillStyle = isLightColor(state.accentColor) ? '#10121A' : '#FFFFFF';
      targetCtx.textAlign = 'center';
      targetCtx.textBaseline = 'middle';
      targetCtx.fillText(text, bx + (boxW + slant) * 0.5, by + boxH * 0.52);
    } else {
      const rr = boxH * 0.5;
      targetCtx.beginPath();
      targetCtx.moveTo(bx + rr, by);
      targetCtx.arcTo(bx + boxW, by, bx + boxW, by + boxH, rr);
      targetCtx.arcTo(bx + boxW, by + boxH, bx, by + boxH, rr);
      targetCtx.arcTo(bx, by + boxH, bx, by, rr);
      targetCtx.arcTo(bx, by, bx + boxW, by, rr);
      targetCtx.closePath();

      targetCtx.fillStyle = 'rgba(14, 15, 22, 0.78)';
      targetCtx.fill();
      targetCtx.strokeStyle = CF.rgba(state.accentColor, 0.88);
      targetCtx.lineWidth = Math.max(2, unit * 0.0026);
      targetCtx.stroke();

      targetCtx.fillStyle = '#FFFFFF';
      targetCtx.textAlign = 'center';
      targetCtx.textBaseline = 'middle';
      targetCtx.fillText(text, bx + boxW * 0.5, by + boxH * 0.52);
    }
    targetCtx.restore();
  }

  function renderCover(options) {
    const opts = options || {};
    const dim = RATIOS[state.ratio] || RATIOS['3:4'];
    const W = dim.w;
    const H = dim.h;
    const unit = Math.min(W, H);

    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }

    ctx.save();
    const tmpl = CF.getTemplate(state.templateId);
    const frameOpts = {
      accentColor: state.accentColor,
      highlightColor: state.highlightColor,
      padScale: state.padScale,
      weightScale: state.weightScale,
      frameBrightness: Math.round(state.weightScale * 100),
      glow: state.frameGlow,
    };

    // 1. Clear canvas & clip entire cover to smooth rounded corners (eliminates sharp corner wedges!)
    ctx.clearRect(0, 0, W, H);
    if (opts.forExport && state.format === 'jpeg') {
      ctx.fillStyle = '#0B0C10';
      ctx.fillRect(0, 0, W, H);
    }

    ctx.save();
    if (typeof CF.applyCoverCornerClip === 'function') {
      CF.applyCoverCornerClip(ctx, W, H);
    }

    ctx.fillStyle = state.frameBgColor;
    ctx.fillRect(0, 0, W, H);

    const imgSource = state.userImage || CF.getSampleArtwork(state.sampleBg, W, H);

    if (tmpl.ambientBackdrop && imgSource) {
      drawAmbientBlurredBackdrop(ctx, imgSource, W, H);
    }

    if (typeof tmpl.drawBeforeClip === 'function') {
      tmpl.drawBeforeClip(ctx, W, H, frameOpts);
    }

    // 2. Draw user/sample photo + bottom fog STRICTLY CLIPPED inside the inner frame window
    ctx.save();
    if (typeof tmpl.clipPath === 'function') {
      tmpl.clipPath(ctx, W, H, frameOpts);
      ctx.clip();
    }

    let imgTopEdge = 0;
    if (imgSource) {
      const iw = imgSource.naturalWidth || imgSource.width;
      const ih = imgSource.naturalHeight || imgSource.height;
      const coverScale = Math.max(W / iw, H / ih) * state.imgScale;
      const drawW = iw * coverScale;
      const drawH = ih * coverScale;
      const dx = (W - drawW) * 0.5 + state.imgX;
      const dy = (H - drawH) * 0.5 + state.imgY;
      imgTopEdge = dy;

      ctx.save();
      ctx.filter = `brightness(${state.imgBrightness}%) contrast(${state.imgContrast}%)`;
      ctx.drawImage(imgSource, dx, dy, drawW, drawH);
      ctx.restore();
    }

    // 3. Progressive top & bottom blur + atmospheric mist (melts hard photo seams seamlessly!)
    if (state.topFog && state.fogStrength > 0) {
      applyTopFog(ctx, W, H, imgTopEdge);
    }
    if (state.bottomFog && state.fogStrength > 0) {
      applyBottomFog(ctx, W, H);
    }
    ctx.restore();

    // 4. Anime Border Frame Overlay (drawn crisply around & above the clipped inner image)
    tmpl.draw(ctx, W, H, frameOpts);

    // 5. Optional Custom Channel Logo / Avatar
    if (state.logoImage) {
      const lSize = state.logoSize * (unit / 1080);
      const margin = unit * 0.095 * state.padScale;
      const lw = state.logoImage.naturalWidth || state.logoImage.width;
      const lh = state.logoImage.naturalHeight || state.logoImage.height;
      const aspect = lw / lh;
      const dw = aspect >= 1 ? lSize : lSize * aspect;
      const dh = aspect >= 1 ? lSize / aspect : lSize;
      let lx = margin;
      let ly = margin;
      if (state.logoPos === 'tr') { lx = W - margin - dw; ly = margin; }
      else if (state.logoPos === 'bl') { lx = margin; ly = H - margin - dh; }
      else if (state.logoPos === 'br') { lx = W - margin - dw; ly = H - margin - dh; }

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = 12;
      ctx.drawImage(state.logoImage, lx, ly, dw, dh);
      ctx.restore();
    }

    // 6. Adaptive Badge / Laurel / Stamp / 5-Star Rating
    drawCornerBadge(ctx, W, H, unit, tmpl, frameOpts);

    // 7. Streamlined Main Title
    lastTextBox = drawMainTitle(ctx, W, H, unit);

    ctx.restore(); // End smooth rounded cover corner clip

    // 8. Non-exported preview helpers
    if (!opts.forExport) {
      if ((hoverOverText || dragMode === 'text') && lastTextBox) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 224, 102, 0.8)';
        ctx.lineWidth = Math.max(2, unit * 0.0024);
        ctx.setLineDash([10, 8]);
        const p = 16;
        ctx.strokeRect(lastTextBox.x - p, lastTextBox.y - p, lastTextBox.w + p * 2, lastTextBox.h + p * 2);
        ctx.restore();
      }

      if (state.showSafeGuide) {
        drawSafeAreaGuide(ctx, W, H, unit);
      }
    }

    ctx.restore();
  }

  // Apple-style ambient color-matched blurred aura derived live from the user's own photo
  function drawAmbientBlurredBackdrop(targetCtx, imgSource, W, H) {
    const bw = Math.max(1, Math.round(W * 0.25));
    const bh = Math.max(1, Math.round(H * 0.25));
    if (blurCanvas.width !== bw || blurCanvas.height !== bh) {
      blurCanvas.width = bw;
      blurCanvas.height = bh;
      maskCanvas.width = bw;
      maskCanvas.height = bh;
    }
    const iw = imgSource.naturalWidth || imgSource.width;
    const ih = imgSource.naturalHeight || imgSource.height;
    const s = Math.max(bw / iw, bh / ih) * 1.28;
    const dw = iw * s;
    const dh = ih * s;

    blurCtx.save();
    blurCtx.clearRect(0, 0, bw, bh);
    blurCtx.filter = 'blur(26px) saturate(140%) brightness(62%)';
    blurCtx.drawImage(imgSource, (bw - dw) * 0.5, (bh - dh) * 0.5, dw, dh);
    blurCtx.restore();

    targetCtx.save();
    targetCtx.drawImage(blurCanvas, 0, 0, W, H);
    // Subtle dark satin vignette so the floating card pops effortlessly
    const vg = targetCtx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.25, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.58);
    vg.addColorStop(0, 'rgba(10, 11, 18, 0.12)');
    vg.addColorStop(1, 'rgba(8, 9, 14, 0.58)');
    targetCtx.fillStyle = vg;
    targetCtx.fillRect(0, 0, W, H);
    targetCtx.restore();
  }

  // Smooth progressive Gaussian blur + atmospheric mist over the TOP portion
  // Also auto-extends cleanly past the photo's top edge if user dragged the photo downward!
  function applyTopFog(targetCtx, W, H, imgTopEdge) {
    const strength = Math.max(0, Math.min(1, state.fogStrength / 100));
    if (strength <= 0.01) return;

    const baseEnd = H * Math.max(0.12, Math.min(0.55, (state.topFogHeight || 24) / 100));
    const seamSafeEnd = imgTopEdge > 0 ? Math.min(H * 0.56, imgTopEdge + H * 0.18) : 0;
    const fadeEndY = Math.max(baseEnd, seamSafeEnd);

    const bw = Math.max(1, Math.round(W * 0.5));
    const bh = Math.max(1, Math.round(H * 0.5));
    if (blurCanvas.width !== bw || blurCanvas.height !== bh) {
      blurCanvas.width = bw;
      blurCanvas.height = bh;
      maskCanvas.width = bw;
      maskCanvas.height = bh;
    }

    const blurPx = Math.max(4, Math.round((bw / 540) * (10 + strength * 26)));
    blurCtx.save();
    blurCtx.clearRect(0, 0, bw, bh);
    blurCtx.filter = 'none';
    blurCtx.drawImage(canvas, 0, 0, bw, bh);
    blurCtx.filter = `blur(${blurPx}px)`;
    const ov = blurPx * 1.4;
    blurCtx.drawImage(canvas, -ov, -ov, bw + ov * 2, bh + ov * 2);
    blurCtx.restore();

    const endHalfY = fadeEndY * 0.5;
    maskCtx.save();
    maskCtx.globalCompositeOperation = 'source-over';
    maskCtx.clearRect(0, 0, bw, bh);
    maskCtx.drawImage(blurCanvas, 0, 0);
    maskCtx.globalCompositeOperation = 'destination-in';
    const mg = maskCtx.createLinearGradient(0, 0, 0, endHalfY);
    mg.addColorStop(0, 'rgba(0, 0, 0, 1)');
    mg.addColorStop(0.52, `rgba(0, 0, 0, ${0.88 * strength + 0.1})`);
    mg.addColorStop(0.82, `rgba(0, 0, 0, ${0.42 * strength})`);
    mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    maskCtx.fillStyle = mg;
    maskCtx.fillRect(0, 0, bw, bh);
    maskCtx.restore();

    targetCtx.save();
    targetCtx.drawImage(maskCanvas, 0, 0, W, H);

    // Smooth atmospheric mist veil from top down past any photo seam
    const mistG = targetCtx.createLinearGradient(0, 0, 0, fadeEndY);
    const seamStop = imgTopEdge > 4 ? Math.min(0.72, Math.max(0.28, (imgTopEdge + H * 0.02) / fadeEndY)) : 0.42;
    if (state.fogMode === 'light') {
      mistG.addColorStop(0, `rgba(248, 244, 252, ${0.95 * strength})`);
      mistG.addColorStop(seamStop, `rgba(248, 244, 252, ${0.82 * strength})`);
      mistG.addColorStop(1, 'rgba(250, 247, 253, 0)');
    } else if (state.fogMode === 'pure') {
      mistG.addColorStop(0, `rgba(14, 15, 24, ${0.65 * strength})`);
      mistG.addColorStop(seamStop, `rgba(14, 15, 24, ${0.35 * strength})`);
      mistG.addColorStop(1, 'rgba(14, 15, 24, 0)');
    } else {
      mistG.addColorStop(0, `rgba(10, 10, 18, ${0.96 * strength})`);
      mistG.addColorStop(seamStop, `rgba(11, 11, 20, ${0.84 * strength})`);
      mistG.addColorStop(0.78, `rgba(12, 12, 22, ${0.36 * strength})`);
      mistG.addColorStop(1, 'rgba(12, 12, 22, 0)');
    }
    targetCtx.fillStyle = mistG;
    targetCtx.fillRect(0, 0, W, fadeEndY);
    targetCtx.restore();
  }

  // Smooth progressive Gaussian blur + atmospheric mist over the lower portion of the image
  function applyBottomFog(targetCtx, W, H) {
    const strength = Math.max(0, Math.min(1, state.fogStrength / 100));
    if (strength <= 0.01) return;

    const fogRatio = Math.max(0.2, Math.min(0.72, state.fogHeight / 100));
    // Start transition slightly higher than nominal fog height for an invisible, dreamy feather
    const fadeStartY = Math.max(0, H * (1 - fogRatio - 0.14));

    // Step A: Half-res progressive Gaussian blur layer
    const bw = Math.max(1, Math.round(W * 0.5));
    const bh = Math.max(1, Math.round(H * 0.5));
    if (blurCanvas.width !== bw || blurCanvas.height !== bh) {
      blurCanvas.width = bw;
      blurCanvas.height = bh;
      maskCanvas.width = bw;
      maskCanvas.height = bh;
    }

    const blurPx = Math.max(3, Math.round((bw / 540) * (10 + strength * 28)));
    blurCtx.save();
    blurCtx.clearRect(0, 0, bw, bh);
    // Solid base prevents transparent alpha bleeding at canvas edges
    blurCtx.filter = 'none';
    blurCtx.drawImage(canvas, 0, 0, bw, bh);
    blurCtx.filter = `blur(${blurPx}px)`;
    // Slight overscan hides edge clamp artifacts completely
    const ov = blurPx * 1.4;
    blurCtx.drawImage(canvas, -ov, -ov, bw + ov * 2, bh + ov * 2);
    blurCtx.restore();

    // Feather blurred layer smoothly from fadeStartY down to bottom
    const startHalfY = fadeStartY * 0.5;
    maskCtx.save();
    maskCtx.globalCompositeOperation = 'source-over';
    maskCtx.clearRect(0, 0, bw, bh);
    maskCtx.drawImage(blurCanvas, 0, 0);
    maskCtx.globalCompositeOperation = 'destination-in';
    const mg = maskCtx.createLinearGradient(0, startHalfY, 0, bh);
    mg.addColorStop(0, 'rgba(0, 0, 0, 0)');
    mg.addColorStop(0.25, `rgba(0, 0, 0, ${0.56 * strength + 0.2})`);
    mg.addColorStop(0.58, `rgba(0, 0, 0, ${0.92 * strength + 0.08})`);
    mg.addColorStop(1, 'rgba(0, 0, 0, 1)');
    maskCtx.fillStyle = mg;
    maskCtx.fillRect(0, 0, bw, bh);
    maskCtx.restore();

    // Composite feathered frosted blur onto main canvas
    targetCtx.save();
    targetCtx.drawImage(maskCanvas, 0, 0, W, H);

    // Step B: Rich atmospheric mist veil so busy lower details truly melt away behind the title
    const mistG = targetCtx.createLinearGradient(0, fadeStartY, 0, H);
    if (state.fogMode === 'light') {
      mistG.addColorStop(0, 'rgba(250, 247, 253, 0)');
      mistG.addColorStop(0.32, `rgba(250, 247, 253, ${0.46 * strength})`);
      mistG.addColorStop(0.66, `rgba(248, 244, 252, ${0.84 * strength})`);
      mistG.addColorStop(1, `rgba(246, 242, 250, ${0.96 * strength})`);
    } else if (state.fogMode === 'pure') {
      mistG.addColorStop(0, 'rgba(20, 22, 36, 0)');
      mistG.addColorStop(0.4, `rgba(20, 22, 36, ${0.26 * strength})`);
      mistG.addColorStop(1, `rgba(16, 18, 32, ${0.56 * strength})`);
    } else {
      // Default 'dark': silky anime twilight mist that hides noisy lower artwork cleanly
      mistG.addColorStop(0, 'rgba(13, 14, 26, 0)');
      mistG.addColorStop(0.28, `rgba(14, 15, 28, ${0.44 * strength})`);
      mistG.addColorStop(0.62, `rgba(12, 13, 24, ${0.84 * strength})`);
      mistG.addColorStop(1, `rgba(10, 11, 20, ${0.96 * strength})`);
    }
    targetCtx.fillStyle = mistG;
    targetCtx.fillRect(0, fadeStartY, W, H - fadeStartY);
    targetCtx.restore();
  }

  function drawMainTitle(targetCtx, W, H, unit) {
    const rawLines = (state.mainTitle || '').split('\n').filter((l) => l.trim().length > 0);
    if (!rawLines.length) return null;

    const scaleFactor = unit / 1080;
    let basePx = state.titleSize * scaleFactor;
    const tmpl = CF.getTemplate(state.templateId);

    // Smart auto-fit cap so long titles stay cleanly inside the thin border
    const safeMaxW = W * 0.86;
    let widest = 0;
    rawLines.forEach((line) => {
      const chars = parseRichLine(line);
      let lw = 0;
      chars.forEach((c) => {
        targetCtx.font = makeFont(c.hi ? basePx * state.keywordScale : basePx, state.font);
        lw += targetCtx.measureText(c.ch).width;
      });
      if (lw > widest) widest = lw;
    });
    if (widest > safeMaxW && widest > 0) {
      basePx *= safeMaxW / widest;
    }
    let padX = unit * 0.095 * state.padScale;
    if (state.align === 'left') {
      if (state.templateId === 'obi_edition') padX = unit * 0.102 * state.padScale;
      else if (state.templateId === 'criterion_mat') padX = unit * 0.064 * state.padScale;
      else if (state.templateId === 'shonen_manga') padX = unit * 0.088 * state.padScale;
      else if (state.templateId === 'cyber_glow') padX = unit * 0.088 * state.padScale;
      else if (state.templateId === 'diagonal_cut') padX = unit * 0.072 * state.padScale;
    }

    let anchorX = W * 0.5;
    if (state.align === 'left') anchorX = padX;
    else if (state.align === 'right') anchorX = W - padX;
    anchorX += state.textOffsetX;

    const lineStep = basePx * 1.2 * (state.keywordScale > 1.2 ? 1.07 : 1.0);
    const blockH = rawLines.length * lineStep;
    const centerY = H * (state.titleY / 100) + state.textOffsetY;
    const startY = centerY - blockH * 0.5 + basePx * 0.86;
    const isLightChin = Boolean(tmpl.lightFooter && state.titleY >= 74);

    let boxMinX = Infinity;
    let boxMinY = Infinity;
    let boxMaxX = -Infinity;
    let boxMaxY = -Infinity;

    rawLines.forEach((line, idx) => {
      const chars = parseRichLine(line);
      const y = startY + idx * lineStep;
      const b = drawRichLine(
        targetCtx,
        chars,
        anchorX,
        y,
        basePx,
        state.keywordScale,
        state.align,
        state.font,
        state.textColor,
        state.highlightColor,
        state.textEffect,
        isLightChin
      );
      boxMinX = Math.min(boxMinX, b.minX);
      boxMaxX = Math.max(boxMaxX, b.maxX);
      boxMinY = Math.min(boxMinY, b.topY);
      boxMaxY = Math.max(boxMaxY, b.botY);
    });

    if (!isFinite(boxMinX)) return null;
    return { x: boxMinX, y: boxMinY, w: boxMaxX - boxMinX, h: boxMaxY - boxMinY };
  }

  function drawSafeAreaGuide(targetCtx, W, H, unit) {
    targetCtx.save();
    let sx, sy, sw, sh, label;
    if (state.ratio === '9:16') {
      sw = W;
      sh = Math.round((W * 4) / 3);
      sx = 0;
      sy = Math.round((H - sh) * 0.5);
      label = '抖音个人主页 3:4 展示区（此框内文字不会被裁切）';
    } else {
      const m = unit * 0.075;
      sx = m;
      sy = m;
      sw = W - m * 2;
      sh = H - m * 2;
      label = '安全显示区参考线（导出图片时会自动隐藏）';
    }

    targetCtx.strokeStyle = 'rgba(255, 222, 92, 0.9)';
    targetCtx.lineWidth = Math.max(2, unit * 0.0025);
    targetCtx.setLineDash([14, 10]);
    targetCtx.strokeRect(sx, sy, sw, sh);

    targetCtx.setLineDash([]);
    const tagPx = Math.max(20, Math.round(unit * 0.022));
    targetCtx.font = makeFont(tagPx, 'sans', 500);
    const tw = targetCtx.measureText(label).width;
    const bx = W * 0.5 - tw * 0.5 - 16;
    const by = Math.max(12, sy + 12);
    targetCtx.fillStyle = 'rgba(16, 18, 22, 0.86)';
    targetCtx.fillRect(bx, by, tw + 32, tagPx + 18);
    targetCtx.fillStyle = '#FFE066';
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';
    targetCtx.fillText(label, W * 0.5, by + (tagPx + 18) * 0.5);
    targetCtx.restore();
  }

  // Render Live Thumbnails for all 8 Anime Border Templates
  function buildTemplateGallery() {
    els.templateGrid.innerHTML = '';
    CF.TEMPLATES.forEach((tmpl) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'template-item' + (tmpl.id === state.templateId ? ' active' : '') + (tmpl.wide ? ' wide' : '');
      btn.dataset.id = tmpl.id;

      const thumb = document.createElement('canvas');
      thumb.className = 'template-thumb';
      thumb.width = 216;
      thumb.height = 288;
      renderThumbnail(thumb, tmpl);

      const label = document.createElement('span');
      label.className = 'template-name';
      label.textContent = tmpl.name;

      btn.appendChild(thumb);
      btn.appendChild(label);
      btn.addEventListener('click', () => applyTemplate(tmpl.id));
      els.templateGrid.appendChild(btn);
    });
  }

  function renderThumbnail(thumbCanvas, tmpl) {
    const tctx = thumbCanvas.getContext('2d');
    const W = thumbCanvas.width;
    const H = thumbCanvas.height;
    const d = tmpl.defaults;

    const frameOpts = {
      accentColor: d.accentColor,
      highlightColor: d.highlightColor,
      padScale: 1.0,
      weightScale: 1.2,
      glow: 0.72,
    };

    tctx.clearRect(0, 0, W, H);
    tctx.save();
    if (typeof CF.applyCoverCornerClip === 'function') {
      CF.applyCoverCornerClip(tctx, W, H);
    }
    tctx.fillStyle = d.frameBgColor;
    tctx.fillRect(0, 0, W, H);

    const art = CF.getSampleArtwork(d.sampleBg, W, H);
    if (tmpl.ambientBackdrop && art) {
      tctx.save();
      tctx.filter = 'blur(8px) brightness(62%)';
      tctx.drawImage(art, -12, -12, W + 24, H + 24);
      tctx.restore();
    }
    if (typeof tmpl.drawBeforeClip === 'function') {
      tmpl.drawBeforeClip(tctx, W, H, frameOpts);
    }

    tctx.save();
    if (typeof tmpl.clipPath === 'function') {
      tmpl.clipPath(tctx, W, H, frameOpts);
      tctx.clip();
    }
    if (art) tctx.drawImage(art, 0, 0, W, H);

    if (d.bottomFog !== false && !tmpl.lightFooter) {
      const sg = tctx.createLinearGradient(0, H * 0.48, 0, H);
      sg.addColorStop(0, 'rgba(12, 13, 24, 0)');
      sg.addColorStop(0.65, 'rgba(12, 13, 24, 0.72)');
      sg.addColorStop(1, 'rgba(10, 11, 20, 0.92)');
      tctx.fillStyle = sg;
      tctx.fillRect(0, H * 0.48, W, H * 0.52);
    }
    tctx.restore();

    tmpl.draw(tctx, W, H, frameOpts);

    // Clean mini title bars indicating text placement
    tctx.save();
    const isLight = Boolean(tmpl.lightFooter);
    const barW1 = W * 0.44;
    const barW2 = W * 0.32;
    const alignLeft = d.align === 'left';
    const x1 = alignLeft ? W * 0.14 : (W - barW1) * 0.5;
    const x2 = alignLeft ? W * 0.14 : (W - barW2) * 0.5;
    const y1 = isLight || tmpl.id === 'obi_edition' || tmpl.id === 'widescreen_stack' ? H * 0.82 : H * 0.75;
    const y2 = y1 + 15;

    tctx.fillStyle = isLight ? '#18181D' : 'rgba(255, 255, 255, 0.92)';
    tctx.fillRect(x1, y1, barW1, 7);
    tctx.fillStyle = d.highlightColor;
    tctx.fillRect(x2, y2, barW2, 9);
    tctx.restore();
    tctx.restore();
  }

  function applyTemplate(id) {
    const tmpl = CF.getTemplate(id);
    const d = tmpl.defaults;
    state.templateId = tmpl.id;
    state.accentColor = d.accentColor;
    state.textColor = d.textColor;
    state.highlightColor = d.highlightColor;
    state.font = d.font;
    state.textEffect = d.textEffect;
    state.align = d.align;
    state.titleY = d.titleY;
    state.bottomFog = d.bottomFog !== false;
    state.fogMode = d.fogMode || 'dark';
    state.fogStrength = d.fogStrength != null ? d.fogStrength : 86;
    state.fogHeight = d.fogHeight != null ? d.fogHeight : 45;
    state.frameBgColor = d.frameBgColor;
    if (!state.userImage) {
      state.sampleBg = d.sampleBg;
    }
    state.textOffsetX = 0;
    state.textOffsetY = 0;
    syncControlsFromState();
    renderCover();
  }

  function buildPaletteSwatches() {
    els.paletteRow.innerHTML = '';
    CF.PALETTES.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.style.background = p.color;
      btn.title = p.name;
      btn.dataset.color = p.color.toLowerCase();
      btn.addEventListener('click', () => {
        state.accentColor = p.color;
        state.highlightColor = p.highlight;
        if (!CF.getTemplate(state.templateId).lightFooter) {
          state.textColor = p.text;
        }
        syncControlsFromState();
        renderCover();
      });
      els.paletteRow.appendChild(btn);
    });
  }

  function syncControlsFromState() {
    const tmpl = CF.getTemplate(state.templateId);
    els.activeTemplateName.textContent = tmpl.name;

    els.templateGrid.querySelectorAll('.template-item').forEach((el) => {
      el.classList.toggle('active', el.dataset.id === state.templateId);
    });

    els.paletteRow.querySelectorAll('.swatch-btn').forEach((el) => {
      el.classList.toggle('active', el.dataset.color === state.accentColor.toLowerCase());
    });
    els.customAccentColor.value = state.accentColor;

    els.ratioGroup.querySelectorAll('.seg-item').forEach((el) => {
      const act = el.dataset.ratio === state.ratio;
      el.classList.toggle('active', act);
      el.setAttribute('aria-checked', String(act));
    });
    els.resolutionReadout.textContent = RATIOS[state.ratio].label;

    els.mainTitleInput.value = state.mainTitle;
    els.badgeInput.value = state.badgeText;
    els.fontSelect.value = state.font;

    els.textEffectGroup.querySelectorAll('.seg-item').forEach((el) => {
      el.classList.toggle('active', el.dataset.effect === state.textEffect);
    });

    els.alignGroup.querySelectorAll('.seg-item').forEach((el) => {
      el.classList.toggle('active', el.dataset.align === state.align);
    });

    els.titleSizeRange.value = state.titleSize;
    els.titleSizeVal.textContent = state.titleSize;
    els.keywordScaleRange.value = Math.round(state.keywordScale * 100);
    els.keywordScaleVal.textContent = `${state.keywordScale.toFixed(2)}×`;
    els.titleYRange.value = state.titleY;
    els.titleYVal.textContent = `${state.titleY}%`;

    els.textColorInput.value = state.textColor;
    els.textColorHex.textContent = state.textColor.toUpperCase();
    els.highlightColorInput.value = state.highlightColor;
    els.highlightColorHex.textContent = state.highlightColor.toUpperCase();

    els.sampleBgGroup.querySelectorAll('.seg-item').forEach((el) => {
      el.classList.toggle('active', !state.userImage && el.dataset.sample === state.sampleBg);
    });
    els.imgScaleRange.value = Math.round(state.imgScale * 100);
    els.imgScaleVal.textContent = `${Math.round(state.imgScale * 100)}%`;
    els.imgBrightnessRange.value = state.imgBrightness;
    els.imgBrightnessVal.textContent = `${state.imgBrightness}%`;
    els.imgContrastRange.value = state.imgContrast;
    els.imgContrastVal.textContent = `${state.imgContrast}%`;
    els.topFogToggle.checked = state.topFog;
    els.bottomFogToggle.checked = state.bottomFog;
    els.fogModeGroup.querySelectorAll('.seg-item').forEach((el) => {
      el.classList.toggle('active', el.dataset.fog === state.fogMode);
    });
    els.fogStrengthRange.value = state.fogStrength;
    els.fogStrengthVal.textContent = `${state.fogStrength}%`;
    els.topFogHeightRange.value = state.topFogHeight;
    els.topFogHeightVal.textContent = `${state.topFogHeight}%`;
    els.fogHeightRange.value = state.fogHeight;
    els.fogHeightVal.textContent = `${state.fogHeight}%`;

    els.logoPosSelect.value = state.logoPos;
    els.logoSizeRange.value = state.logoSize;
    els.logoSizeVal.textContent = state.logoSize;

    els.framePaddingRange.value = Math.round(state.padScale * 100);
    els.framePaddingVal.textContent = `${Math.round(state.padScale * 100)}%`;
    els.frameWeightRange.value = Math.round(state.weightScale * 100);
    els.frameWeightVal.textContent = `${Math.round(state.weightScale * 100)}%`;
    els.frameGlowRange.value = Math.round(state.frameGlow * 100);
    els.frameGlowVal.textContent = `${Math.round(state.frameGlow * 100)}%`;
    els.frameBgColorInput.value = state.frameBgColor;
    els.frameBgColorHex.textContent = state.frameBgColor.toUpperCase();
  }

  function loadImageFile(file, isLogo) {
    if (!file || !file.type.startsWith('image/')) {
      showToast('请选择图片文件（PNG / JPG / WebP）');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        if (isLogo) {
          state.logoImage = img;
          renderCover();
          showToast('已添加频道头像 Logo');
        } else {
          state.userImage = img;
          state.imgScale = 1.0;
          state.imgX = 0;
          state.imgY = 0;
          syncControlsFromState();
          renderCover();
          showToast('封面图已替换');
        }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function getCanvasCoords(ev) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (ev.clientX - rect.left) * scaleX,
      y: (ev.clientY - rect.top) * scaleY,
    };
  }

  function isPointInTextBox(pt) {
    if (!lastTextBox) return false;
    const pad = 24;
    return (
      pt.x >= lastTextBox.x - pad &&
      pt.x <= lastTextBox.x + lastTextBox.w + pad &&
      pt.y >= lastTextBox.y - pad &&
      pt.y <= lastTextBox.y + lastTextBox.h + pad
    );
  }

  function loadPresets() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function savePresets(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      showToast('浏览器本地存储不可用');
    }
  }

  function renderPresetList() {
    const list = loadPresets();
    if (!list.length) {
      els.presetList.innerHTML = '<p class="empty-hint">把常用的边框、配色和字效存下来，下期视频一键套用。</p>';
      return;
    }
    els.presetList.innerHTML = '';
    list.forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = 'preset-item';

      const applyBtn = document.createElement('button');
      applyBtn.type = 'button';
      applyBtn.className = 'preset-apply';
      applyBtn.textContent = p.name;
      applyBtn.addEventListener('click', () => {
        Object.assign(state, p.data);
        syncControlsFromState();
        renderCover();
        showToast(`已套用「${p.name}」`);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'preset-del';
      delBtn.textContent = '删除';
      delBtn.addEventListener('click', () => {
        const next = loadPresets().filter((_, i) => i !== idx);
        savePresets(next);
        renderPresetList();
      });

      row.appendChild(applyBtn);
      row.appendChild(delBtn);
      els.presetList.appendChild(row);
    });
  }

  function exportCover() {
    renderCover({ forExport: true });
    const mime = state.format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const ext = state.format === 'jpeg' ? 'jpg' : 'png';
    const quality = state.format === 'jpeg' ? 0.94 : undefined;

    const cleanTitle = (state.mainTitle || '动漫封面')
      .replace(/[\{\}\[\]\r\n]+/g, '')
      .replace(/[\\/:*?"<>|]/g, '')
      .trim()
      .slice(0, 18) || '动漫封面';
    const filename = `${cleanTitle}_${state.ratio.replace(':', 'x')}.${ext}`;

    const triggerDownload = (url) => {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      renderCover();
      showToast(`已导出高清封面：${filename}`);
    };

    if (canvas.toBlob) {
      canvas.toBlob((blob) => {
        if (!blob) {
          triggerDownload(canvas.toDataURL(mime, quality));
          return;
        }
        const url = URL.createObjectURL(blob);
        triggerDownload(url);
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }, mime, quality);
    } else {
      triggerDownload(canvas.toDataURL(mime, quality));
    }
  }

  function bindEvents() {
    els.ratioGroup.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.seg-item');
      if (!btn) return;
      state.ratio = btn.dataset.ratio;
      syncControlsFromState();
      renderCover();
    });

    els.formatGroup.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.seg-item');
      if (!btn) return;
      state.format = btn.dataset.format;
      els.formatGroup.querySelectorAll('.seg-item').forEach((el) => {
        const act = el === btn;
        el.classList.toggle('active', act);
        el.setAttribute('aria-checked', String(act));
      });
    });

    els.exportBtn.addEventListener('click', exportCover);

    els.customAccentColor.addEventListener('input', (ev) => {
      state.accentColor = ev.target.value;
      syncControlsFromState();
      renderCover();
    });

    els.savePresetBtn.addEventListener('click', () => {
      const tmplName = CF.getTemplate(state.templateId).name;
      const defaultName = `${tmplName} · ${state.ratio}`;
      const name = window.prompt('给这套动漫封面风格起个名字：', defaultName);
      if (!name || !name.trim()) return;
      const list = loadPresets();
      list.unshift({
        name: name.trim(),
        data: {
          ratio: state.ratio,
          templateId: state.templateId,
          accentColor: state.accentColor,
          textColor: state.textColor,
          highlightColor: state.highlightColor,
          frameBgColor: state.frameBgColor,
          font: state.font,
          textEffect: state.textEffect,
          align: state.align,
          titleSize: state.titleSize,
          keywordScale: state.keywordScale,
          titleY: state.titleY,
          topFog: state.topFog,
          topFogHeight: state.topFogHeight,
          bottomFog: state.bottomFog,
          fogMode: state.fogMode,
          fogStrength: state.fogStrength,
          fogHeight: state.fogHeight,
          padScale: state.padScale,
          weightScale: state.weightScale,
          frameGlow: state.frameGlow,
          badgeText: state.badgeText,
        },
      });
      savePresets(list.slice(0, 12));
      renderPresetList();
      showToast(`已保存套版「${name.trim()}」`);
    });

    els.inspectorTabGroup.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.seg-item');
      if (!btn) return;
      const tab = btn.dataset.tab;
      els.inspectorTabGroup.querySelectorAll('.seg-item').forEach((el) => {
        const act = el === btn;
        el.classList.toggle('active', act);
        el.setAttribute('aria-selected', String(act));
      });
      document.querySelectorAll('.tab-pane').forEach((pane) => {
        pane.classList.toggle('active', pane.dataset.pane === tab);
      });
    });

    els.mainTitleInput.addEventListener('input', (ev) => {
      state.mainTitle = ev.target.value;
      renderCover();
    });
    els.badgeInput.addEventListener('input', (ev) => {
      state.badgeText = ev.target.value;
      renderCover();
    });

    els.highlightSelectionBtn.addEventListener('click', () => {
      const ta = els.mainTitleInput;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      if (start === end) {
        showToast('请先用鼠标划选标题里要放大变色的字');
        ta.focus();
        return;
      }
      const val = ta.value;
      const selected = val.slice(start, end);
      const unwrapped = selected.replace(/[\{\}]/g, '');
      const next = val.slice(0, start) + '{' + unwrapped + '}' + val.slice(end);
      ta.value = next;
      state.mainTitle = next;
      ta.focus();
      ta.setSelectionRange(start, start + unwrapped.length + 2);
      renderCover();
    });

    els.textEffectGroup.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.seg-item');
      if (!btn) return;
      state.textEffect = btn.dataset.effect;
      syncControlsFromState();
      renderCover();
    });

    els.fontSelect.addEventListener('change', (ev) => {
      state.font = ev.target.value;
      renderCover();
    });

    els.alignGroup.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.seg-item');
      if (!btn) return;
      state.align = btn.dataset.align;
      state.textOffsetX = 0;
      syncControlsFromState();
      renderCover();
    });

    els.titleSizeRange.addEventListener('input', (ev) => {
      state.titleSize = Number(ev.target.value);
      els.titleSizeVal.textContent = state.titleSize;
      renderCover();
    });
    els.keywordScaleRange.addEventListener('input', (ev) => {
      state.keywordScale = Number(ev.target.value) / 100;
      els.keywordScaleVal.textContent = `${state.keywordScale.toFixed(2)}×`;
      renderCover();
    });
    els.titleYRange.addEventListener('input', (ev) => {
      state.titleY = Number(ev.target.value);
      state.textOffsetY = 0;
      els.titleYVal.textContent = `${state.titleY}%`;
      renderCover();
    });
    els.textColorInput.addEventListener('input', (ev) => {
      state.textColor = ev.target.value;
      els.textColorHex.textContent = state.textColor.toUpperCase();
      renderCover();
    });
    els.highlightColorInput.addEventListener('input', (ev) => {
      state.highlightColor = ev.target.value;
      els.highlightColorHex.textContent = state.highlightColor.toUpperCase();
      renderCover();
    });
    els.resetTextPosBtn.addEventListener('click', () => {
      state.textOffsetX = 0;
      state.textOffsetY = 0;
      state.titleY = CF.getTemplate(state.templateId).defaults.titleY;
      syncControlsFromState();
      renderCover();
    });

    const openImagePicker = () => els.imageFileInput.click();
    els.uploadTriggerBtn.addEventListener('click', openImagePicker);
    els.quickUploadBtn.addEventListener('click', openImagePicker);
    els.imageFileInput.addEventListener('change', (ev) => {
      if (ev.target.files && ev.target.files[0]) {
        loadImageFile(ev.target.files[0], false);
        ev.target.value = '';
      }
    });

    els.sampleBgGroup.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.seg-item');
      if (!btn) return;
      state.userImage = null;
      state.sampleBg = btn.dataset.sample;
      state.imgScale = 1.0;
      state.imgX = 0;
      state.imgY = 0;
      syncControlsFromState();
      renderCover();
    });

    const sampleOrder = ['eclipse', 'neonRain', 'jadeMoon'];
    els.cycleSampleBtn.addEventListener('click', () => {
      state.userImage = null;
      const idx = sampleOrder.indexOf(state.sampleBg);
      state.sampleBg = sampleOrder[(idx + 1) % sampleOrder.length];
      state.imgScale = 1.0;
      state.imgX = 0;
      state.imgY = 0;
      syncControlsFromState();
      renderCover();
    });

    els.fitImageBtn.addEventListener('click', () => {
      state.imgScale = 1.0;
      state.imgX = 0;
      state.imgY = 0;
      syncControlsFromState();
      renderCover();
    });

    els.topFogToggle.addEventListener('change', (ev) => {
      state.topFog = ev.target.checked;
      renderCover();
    });

    els.bottomFogToggle.addEventListener('change', (ev) => {
      state.bottomFog = ev.target.checked;
      renderCover();
    });

    els.safeGuideToggle.addEventListener('change', (ev) => {
      state.showSafeGuide = ev.target.checked;
      renderCover();
    });

    els.imgScaleRange.addEventListener('input', (ev) => {
      state.imgScale = Number(ev.target.value) / 100;
      els.imgScaleVal.textContent = `${Math.round(state.imgScale * 100)}%`;
      renderCover();
    });
    els.imgBrightnessRange.addEventListener('input', (ev) => {
      state.imgBrightness = Number(ev.target.value);
      els.imgBrightnessVal.textContent = `${state.imgBrightness}%`;
      renderCover();
    });
    els.imgContrastRange.addEventListener('input', (ev) => {
      state.imgContrast = Number(ev.target.value);
      els.imgContrastVal.textContent = `${state.imgContrast}%`;
      renderCover();
    });
    els.fogModeGroup.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.seg-item');
      if (!btn) return;
      state.fogMode = btn.dataset.fog;
      state.bottomFog = true;
      syncControlsFromState();
      renderCover();
    });
    els.fogStrengthRange.addEventListener('input', (ev) => {
      state.fogStrength = Number(ev.target.value);
      state.bottomFog = state.fogStrength > 0;
      els.bottomFogToggle.checked = state.bottomFog;
      els.fogStrengthVal.textContent = `${state.fogStrength}%`;
      renderCover();
    });
    els.topFogHeightRange.addEventListener('input', (ev) => {
      state.topFogHeight = Number(ev.target.value);
      state.topFog = true;
      els.topFogToggle.checked = true;
      els.topFogHeightVal.textContent = `${state.topFogHeight}%`;
      renderCover();
    });
    els.fogHeightRange.addEventListener('input', (ev) => {
      state.fogHeight = Number(ev.target.value);
      els.fogHeightVal.textContent = `${state.fogHeight}%`;
      renderCover();
    });

    els.uploadLogoBtn.addEventListener('click', () => els.logoFileInput.click());
    els.logoFileInput.addEventListener('change', (ev) => {
      if (ev.target.files && ev.target.files[0]) {
        loadImageFile(ev.target.files[0], true);
        ev.target.value = '';
      }
    });
    els.clearLogoBtn.addEventListener('click', () => {
      state.logoImage = null;
      renderCover();
      showToast('已移除头像 Logo');
    });
    els.logoPosSelect.addEventListener('change', (ev) => {
      state.logoPos = ev.target.value;
      renderCover();
    });
    els.logoSizeRange.addEventListener('input', (ev) => {
      state.logoSize = Number(ev.target.value);
      els.logoSizeVal.textContent = state.logoSize;
      renderCover();
    });

    els.framePaddingRange.addEventListener('input', (ev) => {
      state.padScale = Number(ev.target.value) / 100;
      els.framePaddingVal.textContent = `${Math.round(state.padScale * 100)}%`;
      renderCover();
    });
    els.frameWeightRange.addEventListener('input', (ev) => {
      state.weightScale = Number(ev.target.value) / 100;
      els.frameWeightVal.textContent = `${Math.round(state.weightScale * 100)}%`;
      renderCover();
    });
    els.frameGlowRange.addEventListener('input', (ev) => {
      state.frameGlow = Number(ev.target.value) / 100;
      els.frameGlowVal.textContent = `${Math.round(state.frameGlow * 100)}%`;
      renderCover();
    });
    els.frameBgColorInput.addEventListener('input', (ev) => {
      state.frameBgColor = ev.target.value;
      els.frameBgColorHex.textContent = state.frameBgColor.toUpperCase();
      renderCover();
    });
    els.resetFrameBtn.addEventListener('click', () => {
      state.padScale = 1.0;
      state.weightScale = 1.0;
      state.frameGlow = 0.75;
      applyTemplate(state.templateId);
      showToast('已恢复当前边框默认参数');
    });

    // Direct canvas dragging for text and background image
    canvas.addEventListener('pointerdown', (ev) => {
      const pt = getCanvasCoords(ev);
      canvas.setPointerCapture(ev.pointerId);
      canvas.classList.add('dragging');
      if (isPointInTextBox(pt)) {
        dragMode = 'text';
        dragStart = { x: pt.x, y: pt.y, origX: state.textOffsetX, origY: state.textOffsetY };
      } else {
        dragMode = 'image';
        dragStart = { x: pt.x, y: pt.y, origX: state.imgX, origY: state.imgY };
      }
      renderCover();
    });

    canvas.addEventListener('pointermove', (ev) => {
      const pt = getCanvasCoords(ev);
      if (dragMode === 'text') {
        state.textOffsetX = dragStart.origX + (pt.x - dragStart.x);
        state.textOffsetY = dragStart.origY + (pt.y - dragStart.y);
        renderCover();
      } else if (dragMode === 'image') {
        state.imgX = dragStart.origX + (pt.x - dragStart.x);
        state.imgY = dragStart.origY + (pt.y - dragStart.y);
        renderCover();
      } else {
        const over = isPointInTextBox(pt);
        if (over !== hoverOverText) {
          hoverOverText = over;
          canvas.style.cursor = over ? 'move' : 'grab';
          renderCover();
        }
      }
    });

    const endDrag = () => {
      if (!dragMode) return;
      dragMode = null;
      canvas.classList.remove('dragging');
      renderCover();
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('pointerleave', () => {
      if (hoverOverText && !dragMode) {
        hoverOverText = false;
        renderCover();
      }
    });

    canvas.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      const delta = ev.deltaY < 0 ? 0.06 : -0.06;
      state.imgScale = Math.min(2.6, Math.max(0.4, state.imgScale + delta));
      els.imgScaleRange.value = Math.round(state.imgScale * 100);
      els.imgScaleVal.textContent = `${Math.round(state.imgScale * 100)}%`;
      renderCover();
    }, { passive: false });

    const stage = els.stageDropzone;
    ['dragenter', 'dragover'].forEach((evt) => {
      stage.addEventListener(evt, (ev) => {
        ev.preventDefault();
        stage.classList.add('drag-over');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      stage.addEventListener(evt, (ev) => {
        ev.preventDefault();
        stage.classList.remove('drag-over');
      });
    });
    stage.addEventListener('drop', (ev) => {
      const files = ev.dataTransfer && ev.dataTransfer.files;
      if (files && files[0]) {
        loadImageFile(files[0], false);
      }
    });

    window.addEventListener('paste', (ev) => {
      const items = ev.clipboardData && ev.clipboardData.items;
      if (!items) return;
      for (const item of items) {
        if (item.type && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            loadImageFile(file, false);
            ev.preventDefault();
            break;
          }
        }
      }
    });
  }

  function init() {
    const refreshAllThumbs = () => {
      els.templateGrid.querySelectorAll('.template-item').forEach((item) => {
        const tmpl = CF.getTemplate(item.dataset.id);
        const thumb = item.querySelector('canvas');
        if (thumb) renderThumbnail(thumb, tmpl);
      });
    };

    CF.setOnAssetReady(() => {
      renderCover();
      refreshAllThumbs();
    });
    CF.preloadAllFrames();

    buildPaletteSwatches();
    buildTemplateGallery();
    renderPresetList();
    syncControlsFromState();
    bindEvents();
    renderCover();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        renderCover();
        refreshAllThumbs();
      });
    }
  }

  init();
})();
