(function (global) {
  'use strict';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hexToRgb(hex) {
    const clean = (hex || '#F5E7C8').replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean.padEnd(6, '0').slice(0, 6);
    const n = parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgba(hex, alpha) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function mixHex(hexA, hexB, t) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    const r = Math.round(a.r + (b.r - a.r) * t);
    const g = Math.round(a.g + (b.g - a.g) * t);
    const bl = Math.round(a.b + (b.b - a.b) * t);
    return `rgb(${r}, ${g}, ${bl})`;
  }

  // Bespoke metallic gradient generator tailored per universe tint
  function forgedGradient(ctx, x0, y0, x1, y1, accent, darkHex, whiteBias) {
    const wb = whiteBias == null ? 0.45 : whiteBias;
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.24, mixHex(accent, '#FFFFFF', wb));
    g.addColorStop(0.52, mixHex(accent, darkHex || '#2A1D0C', 0.4));
    g.addColorStop(0.78, mixHex(accent, '#FFFFFF', Math.min(0.85, wb + 0.25)));
    g.addColorStop(1, mixHex(accent, darkHex || '#1C1308', 0.46));
    return g;
  }

  const PALETTES = [
    { name: '鎏金白', color: '#F5E7C8', highlight: '#F3CB72', text: '#FAF6EE' },
    { name: '星海冰蓝', color: '#7BD8FF', highlight: '#6EE2FF', text: '#F2F9FF' },
    { name: '流沙琥珀', color: '#E8A85E', highlight: '#F5B864', text: '#FBF3E6' },
    { name: '斯巴达金', color: '#D6CC8B', highlight: '#66EAFF', text: '#F6FAEE' },
    { name: '机甲熔橙', color: '#F09042', highlight: '#FFC75C', text: '#FFF6EE' },
    { name: '亚金炽红', color: '#F0533C', highlight: '#FFBE55', text: '#FFF4EE' },
    { name: '异形冷翠', color: '#7AE8A8', highlight: '#8AF5BA', text: '#F0FBF4' },
    { name: '铂金银白', color: '#E8EEF5', highlight: '#FFE07A', text: '#FFFFFF' },
  ];

  const OUTER_RADIUS_RATIO = 0.036;

  function roundRectPath(ctx, x, y, w, h, r, append) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    if (!append) ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function applyCoverCornerClip(ctx, W, H) {
    const r = Math.min(W, H) * OUTER_RADIUS_RATIO;
    roundRectPath(ctx, 0, 0, W, H, r);
    ctx.clip();
  }

  function drawTrackedText(ctx, text, cx, y, tracking) {
    const chars = Array.from(text);
    if (!chars.length) return 0;
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + tracking * Math.max(0, chars.length - 1);
    let x = cx - totalW * 0.5;
    ctx.textAlign = 'left';
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], x, y);
      x += widths[i] + tracking;
    }
    return totalW;
  }

  function drawTaperedRule(ctx, x0, x1, y, thickness, color, fadeLeft, fadeRight) {
    const g = ctx.createLinearGradient(x0, y, x1, y);
    g.addColorStop(0, fadeLeft ? 'rgba(255,255,255,0)' : color);
    g.addColorStop(0.5, color);
    g.addColorStop(1, fadeRight ? 'rgba(255,255,255,0)' : color);
    ctx.save();
    ctx.strokeStyle = g;
    ctx.lineWidth = thickness;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
    ctx.restore();
  }

  function drawGlint(ctx, cx, cy, r, color, glow) {
    ctx.save();
    ctx.translate(cx, cy);
    if (glow > 0) {
      ctx.shadowColor = color;
      ctx.shadowBlur = r * 1.15 * glow;
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    const inner = r * 0.22;
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(inner * 0.4, -inner * 0.4, r, 0);
    ctx.quadraticCurveTo(inner * 0.4, inner * 0.4, 0, r);
    ctx.quadraticCurveTo(-inner * 0.4, inner * 0.4, -r, 0);
    ctx.quadraticCurveTo(-inner * 0.4, -inner * 0.4, 0, -r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 4-Layer Jeweler's Rounded Thin Bevel (flush pixel-0, smooth concentric corners, zero margins!)
  function drawJewelerThinBorder(ctx, W, H, t, outerStyle, innerColor, innerWeight, glowColor, glowStrength) {
    const outerR = Math.min(W, H) * OUTER_RADIUS_RATIO;
    const strokeR = Math.max(6, outerR - t * 0.5);

    ctx.save();
    ctx.strokeStyle = outerStyle;
    ctx.lineWidth = t;
    roundRectPath(ctx, t * 0.5, t * 0.5, W - t, H - t, strokeR);
    ctx.stroke();

    const recessR = Math.max(6, outerR - t);
    ctx.strokeStyle = 'rgba(8, 7, 12, 0.72)';
    ctx.lineWidth = Math.max(1.5, t * 0.2);
    roundRectPath(ctx, t, t, W - t * 2, H - t * 2, recessR);
    ctx.stroke();

    if (glowStrength > 0.02) {
      ctx.save();
      ctx.strokeStyle = rgba(glowColor, 0.58 * glowStrength);
      ctx.lineWidth = Math.max(1.2, t * 0.22);
      ctx.shadowColor = rgba(glowColor, 0.8 * glowStrength);
      ctx.shadowBlur = Math.max(8, t * 2.2 * glowStrength);
      roundRectPath(ctx, t, t, W - t * 2, H - t * 2, recessR);
      ctx.stroke();
      ctx.restore();
    }

    if (innerColor) {
      const gap = t + Math.max(6, Math.min(W, H) * 0.0072);
      const rInner = Math.max(8, outerR - gap);
      ctx.strokeStyle = innerColor;
      ctx.lineWidth = Math.max(1.1, innerWeight);
      roundRectPath(ctx, gap, gap, W - gap * 2, H - gap * 2, rInner);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Shared Collector-Poster Top Crest + Footer + Topic Badge Builder
  function drawCollectorFrameLayout(ctx, W, H, opts, cfg) {
    const unit = Math.min(W, H);
    const t = Math.max(4, unit * 0.0082 * opts.padScale);
    const acc = opts.accentColor;
    const glow = opts.glow;
    const sparkColor = cfg.sparkColor || acc;

    ctx.save();
    // 1. Multi-layer Jeweler's Rounded Thin Bezel
    const borderStyle = forgedGradient(ctx, 0, 0, W, H, acc, cfg.darkMetal, cfg.whiteBias);
    const innerHairColor = rgba(mixHex(acc, '#FFFFFF', 0.44), 0.54);
    drawJewelerThinBorder(ctx, W, H, t, borderStyle, innerHairColor, unit * 0.0014 * opts.weightScale, acc, glow * (cfg.glowMult || 0.6));

    // Optional subtle mid-side tactical telemetry dashes
    if (cfg.sideDashes) {
      const ins = t + Math.max(6, unit * 0.0072);
      ctx.strokeStyle = rgba(mixHex(acc, '#FFFFFF', 0.45), 0.72);
      ctx.lineWidth = Math.max(2.2, unit * 0.0024);
      ctx.lineCap = 'round';
      const dashH = unit * 0.036;
      ctx.beginPath();
      ctx.moveTo(ins, H * 0.5 - dashH);
      ctx.lineTo(ins, H * 0.5 + dashH);
      ctx.moveTo(W - ins, H * 0.5 - dashH);
      ctx.lineTo(W - ins, H * 0.5 + dashH);
      ctx.stroke();
    }

    // 2. Refined Bottom Footer Starlight Ornament
    const footY = H - t - unit * 0.032;
    const fHalf = unit * 0.14;
    drawTaperedRule(ctx, W * 0.5 - fHalf, W * 0.5 - unit * 0.018, footY, 1.35, rgba(acc, 0.64), true, false);
    drawTaperedRule(ctx, W * 0.5 + unit * 0.018, W * 0.5 + fHalf, footY, 1.35, rgba(acc, 0.64), false, true);
    drawGlint(ctx, W * 0.5, footY, unit * 0.0095, sparkColor, glow * 0.85);

    // 3. Top-Center Collector Crest + Wide-Tracked Franchise Title
    const crestCy = unit * 0.079;
    const titleCy = unit * 0.15;

    const vig = ctx.createRadialGradient(W * 0.5, unit * 0.13, unit * 0.02, W * 0.5, unit * 0.13, unit * 0.48);
    vig.addColorStop(0, cfg.vigColor || 'rgba(10, 9, 14, 0.7)');
    vig.addColorStop(0.55, cfg.vigMid || 'rgba(10, 9, 14, 0.26)');
    vig.addColorStop(1, 'rgba(10, 9, 14, 0)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H * 0.55);

    // Bespoke Franchise Emblem
    const crestW = unit * (cfg.crestScale || 0.2);
    const crestFill = ctx.createLinearGradient(0, -34, 0, 42);
    crestFill.addColorStop(0, '#FFFFFF');
    crestFill.addColorStop(0.45, mixHex(acc, '#FFFFFF', 0.36));
    crestFill.addColorStop(1, mixHex(acc, cfg.darkMetal || '#4A3516', 0.46));
    cfg.drawEmblem(ctx, W * 0.5, crestCy, crestW, crestFill, sparkColor, rgba(acc, 0.78), glow);

    // Symmetrical sweeping tapered wing-rules flanking the crest
    const ruleInner = crestW * 0.5 + unit * 0.024;
    const ruleOuter = Math.min(W * 0.39, crestW * 0.5 + unit * 0.215);
    drawTaperedRule(ctx, W * 0.5 - ruleOuter, W * 0.5 - ruleInner, crestCy, 1.75, rgba(mixHex(acc, '#FFFFFF', 0.35), 0.8), true, false);
    drawTaperedRule(ctx, W * 0.5 + ruleInner, W * 0.5 + ruleOuter, crestCy, 1.75, rgba(mixHex(acc, '#FFFFFF', 0.35), 0.8), false, true);
    drawTaperedRule(ctx, W * 0.5 - ruleOuter * 0.76, W * 0.5 - ruleInner - unit * 0.01, crestCy + 5, 1, rgba(acc, 0.36), true, false);
    drawTaperedRule(ctx, W * 0.5 + ruleInner + unit * 0.01, W * 0.5 + ruleOuter * 0.76, crestCy + 5, 1, rgba(acc, 0.36), false, true);

    // Wide-tracked Franchise Masthead
    const titlePx = Math.round(unit * (cfg.titleScale || 0.05));
    const tracking = titlePx * (cfg.tracking || 0.22);
    ctx.save();
    ctx.font = `900 ${titlePx}px "StudioSerifHeavy", "Source Han Serif SC", "Songti SC", serif`;
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(6, 5, 10, 0.94)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 3;
    const textG = ctx.createLinearGradient(W * 0.5, titleCy - titlePx * 0.5, W * 0.5, titleCy + titlePx * 0.45);
    textG.addColorStop(0, '#FFFFFF');
    textG.addColorStop(0.5, mixHex(acc, '#FFFFFF', 0.36));
    textG.addColorStop(1, mixHex(acc, cfg.darkMetal || '#6E4B18', 0.42));
    ctx.fillStyle = textG;
    drawTrackedText(ctx, cfg.title, W * 0.5, titleCy, tracking);
    ctx.restore();

    ctx.restore();
  }

  function drawCollectorTopicBadge(ctx, W, H, unit, text, opts, sparkColor) {
    const cy = unit * 0.222;
    const px = Math.round(unit * 0.05);
    const acc = opts.accentColor;

    ctx.save();
    ctx.font = `900 ${px}px "StudioSerifHeavy", "Songti SC", serif`;
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(6, 5, 10, 0.92)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 3;

    const textG = ctx.createLinearGradient(W * 0.5, cy - px * 0.5, W * 0.5, cy + px * 0.45);
    textG.addColorStop(0, '#FFFFFF');
    textG.addColorStop(0.7, mixHex(acc, '#FFFFFF', 0.72));
    textG.addColorStop(1, mixHex(acc, '#FFFFFF', 0.25));
    ctx.fillStyle = textG;
    const tw = drawTrackedText(ctx, text, W * 0.5, cy, px * 0.14);

    ctx.shadowBlur = 0;
    const dGap = tw * 0.5 + unit * 0.026;
    const rLen = unit * 0.068;
    drawGlint(ctx, W * 0.5 - dGap, cy, unit * 0.0088, sparkColor || acc, 0.75);
    drawGlint(ctx, W * 0.5 + dGap, cy, unit * 0.0088, sparkColor || acc, 0.75);
    drawTaperedRule(ctx, W * 0.5 - dGap - rLen, W * 0.5 - dGap - unit * 0.014, cy, 1.4, rgba(acc, 0.62), true, false);
    drawTaperedRule(ctx, W * 0.5 + dGap + unit * 0.014, W * 0.5 + dGap + rLen, cy, 1.4, rgba(acc, 0.62), false, true);
    ctx.restore();
  }

  function drawFrostedPill(ctx, rightX, y, unit, text, borderColor) {
    const px = Math.round(unit * 0.025);
    ctx.save();
    ctx.font = `700 ${px}px "StudioSans", "Microsoft YaHei", sans-serif`;
    const tw = ctx.measureText(text).width;
    const bw = tw + px * 1.35;
    const bh = px * 1.66;
    const bx = rightX - bw;
    const by = y - bh * 0.5;
    roundRectPath(ctx, bx, by, bw, bh, bh * 0.5);
    ctx.fillStyle = 'rgba(12, 13, 20, 0.62)';
    ctx.fill();
    ctx.strokeStyle = rgba(borderColor, 0.85);
    ctx.lineWidth = Math.max(1.5, unit * 0.002);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + bw * 0.5, by + bh * 0.53);
    ctx.restore();
  }

  // =========================================================================
  // BESPOKE VECTOR EMBLEMS FOR ALL 9 SCI-FI & WARHAMMER-FAMILY UNIVERSES
  // =========================================================================

  // 1. Warhammer 40K Canonical Imperial Aquila (verbatim from lib/wh_hard/type.js)
  const AQUILA_WING = typeof Path2D !== 'undefined'
    ? new Path2D('M1 1L9 -10 6 -20 14 -28 30 -27 33 -19 24 -22 16 -17 21 -8 35 -15 99 -24 92 -14 45 -5 90 -10 84 -2 44 2 79 2 72 10 40 9 67 14 60 20 34 15 46 23 38 25 17 13 12 17 21 29 27 26 27 35 13 35 15 30 8 25 3 36Z')
    : null;
  const AQUILA_EYE = typeof Path2D !== 'undefined' ? new Path2D('M15 -24L22 -24 18 -21Z') : null;
  const AQUILA_TAIL = typeof Path2D !== 'undefined' ? new Path2D('M0 -9L11 5 0 41 -11 5Z') : null;

  function drawAquilaEmblem(ctx, cx, cy, width, fillStyle, _spark, glowColor, glowStrength) {
    if (!AQUILA_WING) return;
    const s = width / 202;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (glowStrength > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 12 * glowStrength;
    }
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = fillStyle;
      ctx.fill(AQUILA_WING);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0D0B10';
      ctx.fill(AQUILA_EYE);
      ctx.restore();
    }
    ctx.fillStyle = fillStyle;
    ctx.fill(AQUILA_TAIL);
    ctx.restore();
  }

  // 2. StarCraft Winged Psi-Star Crest
  function drawStarCraftEmblem(ctx, cx, cy, width, fillStyle, sparkColor, glowColor, glowStrength) {
    const s = width / 220;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (glowStrength > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 14 * glowStrength;
    }
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = fillStyle;
      ctx.beginPath();
      ctx.moveTo(22, -6); ctx.lineTo(108, -26); ctx.lineTo(94, -10); ctx.lineTo(42, 0); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(24, 3); ctx.lineTo(86, -4); ctx.lineTo(74, 9); ctx.lineTo(30, 12); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(20, 15); ctx.lineTo(62, 15); ctx.lineTo(50, 25); ctx.lineTo(16, 22); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#0A1220';
    ctx.beginPath();
    ctx.moveTo(0, -32); ctx.lineTo(24, -14); ctx.lineTo(20, 18); ctx.lineTo(0, 34); ctx.lineTo(-20, 18); ctx.lineTo(-24, -14); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = fillStyle;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.fillStyle = sparkColor;
    ctx.beginPath();
    ctx.moveTo(0, -20); ctx.lineTo(6, -6); ctx.lineTo(17, 0); ctx.lineTo(6, 6);
    ctx.lineTo(0, 22); ctx.lineTo(-6, 6); ctx.lineTo(-17, 0); ctx.lineTo(-6, -6); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 3. Dune Arrakis Eclipse & Twin Moons Crest
  function drawDuneEmblem(ctx, cx, cy, width, fillStyle, sparkColor, glowColor, glowStrength) {
    const s = width / 220;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (glowStrength > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 14 * glowStrength;
    }
    ctx.strokeStyle = fillStyle;
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(0, 0, 29, 0, Math.PI * 2); ctx.stroke();

    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-88, 12); ctx.quadraticCurveTo(0, -14, 88, 12); ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.moveTo(-66, 20); ctx.quadraticCurveTo(0, 2, 66, 20); ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#0E0A08';
    ctx.beginPath(); ctx.arc(0, -2, 18, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = fillStyle;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.shadowColor = sparkColor;
    ctx.shadowBlur = 12 * Math.max(0.5, glowStrength);
    ctx.fillStyle = sparkColor;
    ctx.beginPath();
    ctx.moveTo(0, -11); ctx.lineTo(3.2, -4.5); ctx.lineTo(10, -2); ctx.lineTo(3.2, 0.5);
    ctx.lineTo(0, 7); ctx.lineTo(-3.2, 0.5); ctx.lineTo(-10, -2); ctx.lineTo(-3.2, -4.5); ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = fillStyle;
    ctx.beginPath(); ctx.arc(-50, -3, 3.6, 0, Math.PI * 2); ctx.arc(50, -3, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 4. Halo Orbital Ringworld & UNSC Winged Chevron Crest (光环)
  function drawHaloEmblem(ctx, cx, cy, width, fillStyle, sparkColor, glowColor, glowStrength) {
    const s = width / 220;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (glowStrength > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 14 * glowStrength;
    }

    // Sweeping angled UNSC Spartan wing bars
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = fillStyle;
      ctx.beginPath();
      ctx.moveTo(34, -4); ctx.lineTo(96, -14); ctx.lineTo(86, -3); ctx.lineTo(38, 4); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(34, 8); ctx.lineTo(74, 4); ctx.lineTo(66, 13); ctx.lineTo(32, 15); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // Iconic tilted Halo Ringworld orbital ellipse (double-track luminous ring!)
    ctx.save();
    ctx.rotate(-0.22);
    ctx.strokeStyle = fillStyle;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 48, 20, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = sparkColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 42, 15, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Central Forerunner Reclamation diamond core
    ctx.shadowColor = sparkColor;
    ctx.shadowBlur = 14 * Math.max(0.5, glowStrength);
    ctx.fillStyle = '#0B1316';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = sparkColor;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.fillStyle = sparkColor;
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 5. BattleTech / MechWarrior Heavy Mech Targeting & Armor Crest (战斗机甲)
  function drawBattleTechEmblem(ctx, cx, cy, width, fillStyle, sparkColor, glowColor, glowStrength) {
    const s = width / 220;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (glowStrength > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 13 * glowStrength;
    }

    // Heavy angular armored shoulder plates flanking the central mech crosshair
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = fillStyle;
      ctx.beginPath();
      ctx.moveTo(28, -14); ctx.lineTo(84, -20); ctx.lineTo(98, -6); ctx.lineTo(88, 6); ctx.lineTo(32, 4); ctx.closePath();
      ctx.fill();
      // Lower armor strut
      ctx.beginPath();
      ctx.moveTo(30, 10); ctx.lineTo(74, 10); ctx.lineTo(64, 21); ctx.lineTo(26, 18); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Central Octagonal BattleMech Visor / Targeting Reticle
    ctx.fillStyle = '#120E0B';
    ctx.beginPath();
    ctx.moveTo(-14, -28); ctx.lineTo(14, -28); ctx.lineTo(28, -14); ctx.lineTo(28, 14);
    ctx.lineTo(14, 28); ctx.lineTo(-14, 28); ctx.lineTo(-28, 14); ctx.lineTo(-28, -14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = fillStyle;
    ctx.lineWidth = 3.6;
    ctx.stroke();

    // Glowing amber targeting crosshair & glowing mech optic bar
    ctx.strokeStyle = sparkColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-16, 0); ctx.lineTo(-6, 0);
    ctx.moveTo(6, 0); ctx.lineTo(16, 0);
    ctx.moveTo(0, -16); ctx.lineTo(0, -6);
    ctx.moveTo(0, 6); ctx.lineTo(0, 16);
    ctx.stroke();

    ctx.fillStyle = sparkColor;
    ctx.beginPath();
    ctx.moveTo(0, -7); ctx.lineTo(7, 0); ctx.lineTo(0, 7); ctx.lineTo(-7, 0); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 6. DOOM Argent Slayer Sigil & Twin Blade Crest (毁灭战士)
  function drawDoomEmblem(ctx, cx, cy, width, fillStyle, sparkColor, glowColor, glowStrength) {
    const s = width / 220;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (glowStrength > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 14 * glowStrength;
    }
    // Sharp aggressive twin slayer blades flanking the Argent rune
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = fillStyle;
      ctx.beginPath();
      ctx.moveTo(22, -16); ctx.lineTo(94, -22); ctx.lineTo(74, -4); ctx.lineTo(26, -2); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(24, 4); ctx.lineTo(68, 4); ctx.lineTo(54, 18); ctx.lineTo(20, 16); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // Iconic Slayer-inspired central pointed Argent rune chevron
    ctx.strokeStyle = sparkColor;
    ctx.lineWidth = 4.2;
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(0, 32);
    ctx.moveTo(-22, -10);
    ctx.lineTo(0, -28);
    ctx.lineTo(22, -10);
    ctx.moveTo(-16, 6);
    ctx.lineTo(16, 6);
    ctx.moveTo(-12, 16);
    ctx.lineTo(0, 28);
    ctx.lineTo(12, 16);
    ctx.stroke();
    ctx.restore();
  }

  // 7. Mass Effect Mass Relay Dual-Gyro Ring Crest (质量效应)
  function drawMassEffectEmblem(ctx, cx, cy, width, fillStyle, sparkColor, glowColor, glowStrength) {
    const s = width / 220;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (glowStrength > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 14 * glowStrength;
    }
    // Iconic sleek Mass Relay twin swept arms
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = fillStyle;
      ctx.beginPath();
      ctx.moveTo(28, -9); ctx.quadraticCurveTo(64, -14, 102, -4); ctx.lineTo(86, 4); ctx.quadraticCurveTo(54, -2, 28, 3); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Intersecting dual gyroscopic Mass Relay rings
    ctx.strokeStyle = fillStyle;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 12, 0.55, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 12, -0.55, 0, Math.PI * 2); ctx.stroke();

    // Glowing eezo sapphire/N7 core
    ctx.fillStyle = sparkColor;
    ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 8. Alien Deep-Space Bio-Ring & Crescent Crest (异形)
  function drawAlienEmblem(ctx, cx, cy, width, fillStyle, sparkColor, glowColor, glowStrength) {
    const s = width / 220;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (glowStrength > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 14 * glowStrength;
    }
    // Sleek Weyland-inspired twin corporate geometric wings
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.strokeStyle = fillStyle;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(32, -8); ctx.lineTo(86, -8); ctx.lineTo(74, 8); ctx.lineTo(32, 8);
      ctx.stroke();
      ctx.restore();
    }
    // Eerie bio-containment ring + glowing acid-emerald vertical slit core
    ctx.fillStyle = '#09120E';
    ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = fillStyle;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = sparkColor;
    ctx.beginPath();
    ctx.moveTo(0, -17); ctx.quadraticCurveTo(9, 0, 0, 17); ctx.quadraticCurveTo(-9, 0, 0, -17); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 9. Fallout Brotherhood Gear & Steel Wings Crest (辐射)
  function drawFalloutEmblem(ctx, cx, cy, width, fillStyle, sparkColor, glowColor, glowStrength) {
    const s = width / 220;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (glowStrength > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 13 * glowStrength;
    }
    // Flanking stylized steel wings
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = fillStyle;
      ctx.beginPath();
      ctx.moveTo(28, -10); ctx.lineTo(94, -18); ctx.lineTo(84, -6); ctx.lineTo(32, -1); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(30, 4); ctx.lineTo(76, 2); ctx.lineTo(66, 12); ctx.lineTo(28, 13); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // Iconic 8-tooth Vault / Brotherhood Gear Wheel
    ctx.fillStyle = fillStyle;
    const teeth = 8;
    const rOut = 26, rIn = 19;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = a0 + 0.22;
      const a2 = a0 + 0.44;
      const a3 = ((i + 1) / teeth) * Math.PI * 2;
      const p0x = Math.cos(a0) * rIn, p0y = Math.sin(a0) * rIn;
      if (i === 0) ctx.moveTo(p0x, p0y);
      else ctx.lineTo(p0x, p0y);
      ctx.lineTo(Math.cos(a1) * rOut, Math.sin(a1) * rOut);
      ctx.lineTo(Math.cos(a2) * rOut, Math.sin(a2) * rOut);
      ctx.lineTo(Math.cos(a3) * rIn, Math.sin(a3) * rIn);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0B1018';
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = sparkColor;
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 10. Hyperion Time Tombs Spire & Shrike Chrome-Thorn Crest (海伯利安)
  function drawHyperionEmblem(ctx, cx, cy, width, fillStyle, sparkColor, glowColor, glowStrength) {
    const s = width / 220;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (glowStrength > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 14 * glowStrength;
    }

    // Symmetrical liquid-chrome Shrike thorn blades & jagged time-wings
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = fillStyle;
      // Upper sweeping chrome razor-thorn arc
      ctx.beginPath();
      ctx.moveTo(20, -4);
      ctx.lineTo(102, -26);
      ctx.lineTo(82, -8);
      ctx.lineTo(96, 2);
      ctx.lineTo(66, 6);
      ctx.lineTo(24, 2);
      ctx.closePath();
      ctx.fill();

      // Lower inverse-time chrome thorn blade
      ctx.beginPath();
      ctx.moveTo(18, 9);
      ctx.lineTo(74, 16);
      ctx.lineTo(54, 24);
      ctx.lineTo(14, 16);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Central Time Tomb Inverse-Hourglass / Spire Obelisk
    ctx.fillStyle = '#0B0C14';
    ctx.beginPath();
    ctx.moveTo(0, -35);
    ctx.lineTo(20, -10);
    ctx.lineTo(10, 0);
    ctx.lineTo(20, 12);
    ctx.lineTo(0, 36);
    ctx.lineTo(-20, 12);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-20, -10);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = fillStyle;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Glowing Crimson Shrike-Eye diamond core burning at the nexus of time!
    ctx.shadowColor = sparkColor;
    ctx.shadowBlur = 14 * Math.max(0.5, glowStrength);
    ctx.fillStyle = sparkColor;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(5.5, 0);
    ctx.lineTo(0, 13);
    ctx.lineTo(-5.5, 0);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  // 11. Dead Space Marker Double-Helix Spire & RIG Visor Crest (死亡空间)
  function drawDeadSpaceEmblem(ctx, cx, cy, width, fillStyle, sparkColor, glowColor, glowStrength) {
    const s = width / 220;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (glowStrength > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 14 * glowStrength;
    }

    // Flanking industrial USG Ishimura RIG-bar wing ribs (3 glowing cyan visor bars per side!)
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = fillStyle;
      ctx.beginPath();
      ctx.moveTo(24, -14); ctx.lineTo(94, -19); ctx.lineTo(88, -11); ctx.lineTo(26, -7); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(26, -2); ctx.lineTo(82, -5); ctx.lineTo(76, 3); ctx.lineTo(26, 5); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(24, 10); ctx.lineTo(68, 9); ctx.lineTo(60, 17); ctx.lineTo(22, 16); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // Central Iconic Marker Double-Helix Twin Spires converging upward
    ctx.strokeStyle = sparkColor;
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    // Left helix spire
    ctx.moveTo(-14, 30);
    ctx.bezierCurveTo(-22, 10, 10, -8, -4, -34);
    // Right helix spire
    ctx.moveTo(14, 30);
    ctx.bezierCurveTo(22, 10, -10, -8, 4, -34);
    ctx.stroke();

    // Marker base pedestal & glowing RIG core nexus
    ctx.fillStyle = fillStyle;
    ctx.beginPath();
    ctx.moveTo(-18, 32); ctx.lineTo(18, 32); ctx.lineTo(13, 25); ctx.lineTo(-13, 25); ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, -1, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 12. Event Horizon Gravity-Drive Tri-Ring Singularity Crest (黑洞表面)
  function drawEventHorizonEmblem(ctx, cx, cy, width, fillStyle, sparkColor, glowColor, glowStrength) {
    const s = width / 220;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (glowStrength > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 15 * glowStrength;
    }

    // Sweeping gravitational-lensing accretion arcs flanking the black hole core
    ctx.strokeStyle = fillStyle;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 88, 12, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Iconic Event Horizon 3-axis rotating Gravity Drive gyroscope rings
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = fillStyle;
    ctx.beginPath(); ctx.ellipse(0, 0, 32, 14, 0.58, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, 32, 14, -0.58, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.stroke();

    // Pitch-black Warp Singularity Event Horizon disc
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#05040A';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();

    // Glowing violet-white photon-ring rim around the black hole
    ctx.shadowColor = sparkColor;
    ctx.shadowBlur = 14 * Math.max(0.5, glowStrength);
    ctx.strokeStyle = sparkColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();

    // Tiny gravitational star flare on photon ring rim
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(12, -12, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 13. Machine Empire Cybernetic Core & Neural Blade Wings Crest (机械帝国)
  function drawMachineEmpireEmblem(ctx, cx, cy, width, fillStyle, sparkColor, glowColor, glowStrength) {
    const s = width / 220;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (glowStrength > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 13 * glowStrength;
    }

    // Symmetrical precision mechanical circuit-blade wings
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = fillStyle;
      // Upper angular servo-wing
      ctx.beginPath();
      ctx.moveTo(28, -14); ctx.lineTo(96, -22); ctx.lineTo(104, -12); ctx.lineTo(82, -5); ctx.lineTo(30, -5); ctx.closePath();
      ctx.fill();
      // Mid circuit strut with terminal node
      ctx.strokeStyle = fillStyle;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(30, 3); ctx.lineTo(66, 3); ctx.lineTo(74, 11); ctx.lineTo(88, 11);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(91, 11, 4, 0, Math.PI * 2); ctx.fill();
      // Lower armor winglet
      ctx.beginPath();
      ctx.moveTo(24, 14); ctx.lineTo(58, 14); ctx.lineTo(48, 23); ctx.lineTo(20, 20); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Central Hexagonal Machine-Mind Processor Core
    ctx.fillStyle = '#0D1016';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * 28;
      const y = Math.sin(a) * 28;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = fillStyle;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Inner robotic optic ring + blazing crimson AI-core eye
    ctx.strokeStyle = sparkColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();

    ctx.shadowColor = sparkColor;
    ctx.shadowBlur = 14 * Math.max(0.5, glowStrength);
    ctx.fillStyle = sparkColor;
    ctx.beginPath(); ctx.arc(0, 0, 6.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFF2F0';
    ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 14. Cthulhu Mythos Elder Sign Star & Abyssal Wings Crest (克苏鲁)
  function drawCthulhuEmblem(ctx, cx, cy, width, fillStyle, sparkColor, glowColor, glowStrength) {
    const s = width / 220;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (glowStrength > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 15 * glowStrength;
    }

    // Symmetrical sweeping abyssal bat-like cosmic wings & curling tentacles
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = fillStyle;
      // Upper arched eldritch membrane wing
      ctx.beginPath();
      ctx.moveTo(26, -8);
      ctx.quadraticCurveTo(60, -28, 102, -16);
      ctx.quadraticCurveTo(78, -4, 86, 4);
      ctx.quadraticCurveTo(58, -2, 28, 6);
      ctx.closePath();
      ctx.fill();

      // Lower curling abyssal tendril flourish
      ctx.strokeStyle = fillStyle;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(24, 10);
      ctx.bezierCurveTo(46, 12, 58, 26, 72, 18);
      ctx.stroke();
      ctx.restore();
    }

    // Central Forbidden Arcane Outer Circle
    ctx.fillStyle = '#071211';
    ctx.beginPath();
    ctx.arc(0, 0, 29, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = fillStyle;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Classic 5-pointed Elder Sign pentagram inscribed inside the seal
    ctx.strokeStyle = fillStyle;
    ctx.lineWidth = 2.1;
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    const starOrder = [0, 2, 4, 1, 3];
    for (let i = 0; i <= 5; i++) {
      const idx = starOrder[i % 5];
      const a = (idx / 5) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * 25;
      const y = Math.sin(a) * 25;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();

    // Glowing Abyssal Vertical-Slit Eye of the Old Ones at the center
    ctx.shadowColor = sparkColor;
    ctx.shadowBlur = 14 * Math.max(0.5, glowStrength);
    ctx.fillStyle = sparkColor;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.quadraticCurveTo(10, 0, 0, 13);
    ctx.quadraticCurveTo(-10, 0, 0, -13);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#071211';
    ctx.beginPath();
    ctx.ellipse(0, 0, 2.2, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 15. Three-Body Problem Tri-Sun Chaotic Orbits & Mirror Droplet Crest (三体)
  function drawThreeBodyEmblem(ctx, cx, cy, width, fillStyle, sparkColor, glowColor, glowStrength) {
    const s = width / 220;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (glowStrength > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 14 * glowStrength;
    }

    // Sweeping cosmic dark-forest orbital arcs flanking the tri-sun system
    ctx.strokeStyle = fillStyle;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(0, 0, 86, 14, 0, 0, Math.PI * 2); ctx.stroke();

    // Three intersecting chaotic solar orbits (iconic Three-Body choreography)
    ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.ellipse(0, 0, 44, 17, 0.56, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, 44, 17, -0.56, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, 24, 34, 0, 0, Math.PI * 2); ctx.stroke();

    // Three glowing Suns positioned on the chaotic orbits
    const suns = [
      { x: -34, y: -15, r: 4.8 },
      { x: 35, y: -12, r: 4.2 },
      { x: 0, y: 31, r: 4.4 },
    ];
    ctx.shadowColor = sparkColor;
    ctx.shadowBlur = 12 * Math.max(0.5, glowStrength);
    for (const sun of suns) {
      ctx.fillStyle = sparkColor;
      ctx.beginPath(); ctx.arc(sun.x, sun.y, sun.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(sun.x, sun.y, sun.r * 0.45, 0, Math.PI * 2); ctx.fill();
    }

    // Central Strong-Interaction Mirror Droplet (水滴) gleaming at the heart
    ctx.shadowColor = '#FFFFFF';
    ctx.shadowBlur = 14 * Math.max(0.5, glowStrength);
    const dropG = ctx.createLinearGradient(-12, -16, 12, 16);
    dropG.addColorStop(0, '#FFFFFF');
    dropG.addColorStop(0.45, '#D4ECFF');
    dropG.addColorStop(1, '#5A8CC8');
    ctx.fillStyle = dropG;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.bezierCurveTo(6, -6, 12, 1, 12, 7);
    ctx.arc(0, 7, 12, 0, Math.PI, false);
    ctx.bezierCurveTo(-12, 1, -6, -6, 0, -18);
    ctx.closePath();
    ctx.fill();

    // Specular mirror highlight glint on the droplet
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(-3.5, 4, 2.2, 5.2, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Art-directed sample backdrops
  const sampleCache = new Map();

  function getSampleArtwork(kind, W, H) {
    if (kind === 'solid') return null;
    const key = `${kind}_${W}_${H}`;
    if (sampleCache.has(key)) return sampleCache.get(key);

    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const ctx = off.getContext('2d');
    const rand = mulberry32(kind === 'eclipse' ? 60123 : kind === 'neonRain' ? 80802 : 40991);

    if (kind === 'eclipse') {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0C1020');
      bg.addColorStop(0.32, '#1C1A33');
      bg.addColorStop(0.58, '#5E2A3C');
      bg.addColorStop(0.76, '#D16C52');
      bg.addColorStop(0.9, '#2A1D2B');
      bg.addColorStop(1, '#0F0D16');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const sx = W * 0.5;
      const sy = H * 0.42;
      const sr = Math.min(W, H) * 0.145;
      const corona = ctx.createRadialGradient(sx, sy, sr * 0.78, sx, sy, sr * 3.8);
      corona.addColorStop(0, 'rgba(255, 245, 214, 0.96)');
      corona.addColorStop(0.18, 'rgba(255, 190, 128, 0.62)');
      corona.addColorStop(0.45, 'rgba(218, 92, 82, 0.25)');
      corona.addColorStop(1, 'rgba(18, 14, 28, 0)');
      ctx.fillStyle = corona;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = '#151221';
      ctx.beginPath(); ctx.arc(sx, sy, sr * 0.92, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 238, 196, 0.92)';
      ctx.lineWidth = Math.max(2.5, W * 0.0038);
      ctx.beginPath(); ctx.arc(sx, sy, sr * 0.95, 0, Math.PI * 2); ctx.stroke();

      const fx = sx + Math.cos(-0.65) * sr * 0.95;
      const fy = sy + Math.sin(-0.65) * sr * 0.95;
      const fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, sr * 0.9);
      fg.addColorStop(0, '#FFFFFF');
      fg.addColorStop(0.25, 'rgba(255, 230, 175, 0.7)');
      fg.addColorStop(1, 'rgba(255, 200, 120, 0)');
      ctx.fillStyle = fg;
      ctx.fillRect(fx - sr, fy - sr, sr * 2, sr * 2);

      [
        { base: 0.65, amp: 0.06, col: 'rgba(42, 24, 42, 0.72)' },
        { base: 0.73, amp: 0.055, col: 'rgba(26, 17, 30, 0.88)' },
        { base: 0.81, amp: 0.04, col: 'rgba(15, 12, 22, 0.98)' },
      ].forEach((rd, idx) => {
        ctx.fillStyle = rd.col;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let i = 0; i <= 48; i++) {
          const u = i / 48;
          const y = H * rd.base - (Math.sin(u * 6.4 + idx * 1.9) * 0.55 + Math.cos(u * 13.5 + idx) * 0.3) * H * rd.amp;
          ctx.lineTo(u * W, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      });

      for (let i = 0; i < 45; i++) {
        ctx.fillStyle = `rgba(255, 248, 235, ${0.25 + rand() * 0.6})`;
        ctx.beginPath(); ctx.arc(rand() * W, rand() * H * 0.42, (0.8 + rand() * 1.8) * (W / 1080), 0, Math.PI * 2); ctx.fill();
      }
    } else if (kind === 'neonRain') {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#07131E');
      bg.addColorStop(0.42, '#102A3D');
      bg.addColorStop(0.75, '#2A1830');
      bg.addColorStop(1, '#0C0D14');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      [
        [0.26, 0.34, 0.44, 'rgba(34, 206, 224, 0.36)'],
        [0.74, 0.38, 0.42, 'rgba(255, 86, 102, 0.35)'],
        [0.5, 0.52, 0.36, 'rgba(255, 198, 104, 0.28)'],
      ].forEach(([x, y, r, col]) => {
        const g = ctx.createRadialGradient(W * x, H * y, 6, W * x, H * y, W * r);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      });

      for (let i = 0; i < 15; i++) {
        const bw = (W / 15) * (0.72 + rand() * 0.85);
        const bx = (i / 15) * W - bw * 0.15;
        const bh = H * (0.26 + rand() * 0.4);
        const by = H * 0.68 - bh * 0.6;
        ctx.fillStyle = i % 2 === 0 ? '#0A131F' : '#101726';
        ctx.fillRect(bx, by, bw, H - by);
        if (rand() > 0.4) {
          ctx.fillStyle = i % 3 === 0 ? 'rgba(64, 228, 255, 0.42)' : i % 3 === 1 ? 'rgba(255, 96, 120, 0.42)' : 'rgba(255, 210, 118, 0.42)';
          ctx.fillRect(bx + bw * 0.2, by + bh * 0.24, bw * 0.55, Math.max(6, H * 0.012));
        }
      }

      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 220, 148, 0.14)' : 'rgba(84, 224, 255, 0.13)';
        ctx.beginPath(); ctx.arc(rand() * W, rand() * H * 0.75, (10 + rand() * 32) * (W / 1080), 0, Math.PI * 2); ctx.fill();
      }
    } else if (kind === 'jadeMoon') {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#102229');
      bg.addColorStop(0.36, '#1E4047');
      bg.addColorStop(0.68, '#4E7B78');
      bg.addColorStop(0.86, '#C4BFA8');
      bg.addColorStop(1, '#1A262A');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const mx = W * 0.56;
      const my = H * 0.34;
      const mr = Math.min(W, H) * 0.125;
      const halo = ctx.createRadialGradient(mx, my, mr * 0.3, mx, my, mr * 3.6);
      halo.addColorStop(0, 'rgba(252, 244, 222, 0.92)');
      halo.addColorStop(0.3, 'rgba(208, 222, 198, 0.34)');
      halo.addColorStop(1, 'rgba(22, 46, 52, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = '#FBF5E4';
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();

      [
        { y: 0.56, amp: 0.1, col: 'rgba(24, 52, 56, 0.62)' },
        { y: 0.66, amp: 0.11, col: 'rgba(16, 36, 42, 0.84)' },
        { y: 0.77, amp: 0.08, col: 'rgba(12, 24, 29, 0.96)' },
      ].forEach((ly, idx) => {
        ctx.fillStyle = ly.col;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let i = 0; i <= 50; i++) {
          const u = i / 50;
          const ridge = Math.sin(u * 5.2 + idx * 2.2) * 0.5 + Math.cos(u * 12 + idx) * 0.28;
          ctx.lineTo(u * W, H * ly.y - ridge * H * ly.amp);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      });
    }

    if (sampleCache.size > 16) sampleCache.clear();
    sampleCache.set(key, off);
    return off;
  }

  // =========================================================================
  // 10 UNIFIED COLLECTOR-EDITION SCI-FI & WARHAMMER-FAMILY COVER TEMPLATES
  // =========================================================================
  const TEMPLATES = [
    // 1. 战锤40K (Warhammer 40K)
    {
      id: 'wh40k',
      name: '战锤40K',
      defaults: {
        accentColor: '#F5E7C8',
        textColor: '#FAF6EE',
        highlightColor: '#F3CB72',
        font: 'serif',
        textEffect: 'glow',
        align: 'center',
        titleY: 80,
        sampleBg: 'eclipse',
        bottomFog: true,
        fogMode: 'dark',
        fogStrength: 86,
        fogHeight: 44,
        frameBgColor: '#0B0A0F',
      },
      draw(ctx, W, H, opts) {
        drawCollectorFrameLayout(ctx, W, H, opts, {
          title: '战锤40K',
          titleScale: 0.048,
          tracking: 0.2,
          crestScale: 0.195,
          darkMetal: '#6E5120',
          whiteBias: 0.55,
          sparkColor: '#FFF6E0',
          drawEmblem: drawAquilaEmblem,
        });
      },
      drawBadge(ctx, W, H, unit, text, opts) {
        drawCollectorTopicBadge(ctx, W, H, unit, text, opts, '#F55442');
      },
    },

    // 2. 星际争霸 (StarCraft)
    {
      id: 'starcraft',
      name: '星际争霸',
      defaults: {
        accentColor: '#7BD8FF',
        textColor: '#F2F9FF',
        highlightColor: '#6EE2FF',
        font: 'serif',
        textEffect: 'glow',
        align: 'center',
        titleY: 80,
        sampleBg: 'neonRain',
        bottomFog: true,
        fogMode: 'dark',
        fogStrength: 86,
        fogHeight: 44,
        frameBgColor: '#090F1A',
      },
      draw(ctx, W, H, opts) {
        drawCollectorFrameLayout(ctx, W, H, opts, {
          title: '星际争霸',
          titleScale: 0.05,
          tracking: 0.22,
          crestScale: 0.21,
          darkMetal: '#184A82',
          whiteBias: 0.45,
          sparkColor: '#A6EEFF',
          sideDashes: true,
          vigColor: 'rgba(7, 14, 28, 0.72)',
          vigMid: 'rgba(7, 14, 28, 0.28)',
          drawEmblem: drawStarCraftEmblem,
        });
      },
      drawBadge(ctx, W, H, unit, text, opts) {
        drawCollectorTopicBadge(ctx, W, H, unit, text, opts, '#7AE8FF');
      },
    },

    // 3. 沙丘 (Dune)
    {
      id: 'dune',
      name: '沙丘',
      defaults: {
        accentColor: '#E8A85E',
        textColor: '#FBF3E6',
        highlightColor: '#F5B864',
        font: 'serif',
        textEffect: 'glow',
        align: 'center',
        titleY: 80,
        sampleBg: 'eclipse',
        bottomFog: true,
        fogMode: 'dark',
        fogStrength: 86,
        fogHeight: 44,
        frameBgColor: '#120C09',
      },
      draw(ctx, W, H, opts) {
        drawCollectorFrameLayout(ctx, W, H, opts, {
          title: '沙丘',
          titleScale: 0.056,
          tracking: 0.65,
          crestScale: 0.22,
          darkMetal: '#6E3510',
          whiteBias: 0.36,
          sparkColor: '#66DEFF',
          vigColor: 'rgba(18, 11, 7, 0.72)',
          vigMid: 'rgba(18, 11, 7, 0.28)',
          drawEmblem: drawDuneEmblem,
        });
      },
      drawBadge(ctx, W, H, unit, text, opts) {
        drawCollectorTopicBadge(ctx, W, H, unit, text, opts, '#66DEFF');
      },
    },

    // 4. 海伯利安 (Hyperion)
    {
      id: 'hyperion',
      name: '海伯利安',
      defaults: {
        accentColor: '#D6DFEC',
        textColor: '#F5F7FC',
        highlightColor: '#FF4B5C',
        font: 'serif',
        textEffect: 'glow',
        align: 'center',
        titleY: 80,
        sampleBg: 'eclipse',
        bottomFog: true,
        fogMode: 'dark',
        fogStrength: 86,
        fogHeight: 44,
        frameBgColor: '#0B0C14',
      },
      draw(ctx, W, H, opts) {
        drawCollectorFrameLayout(ctx, W, H, opts, {
          title: '海伯利安',
          titleScale: 0.05,
          tracking: 0.22,
          crestScale: 0.215,
          darkMetal: '#333C52',
          whiteBias: 0.62,
          sparkColor: '#FF4354',
          glowMult: 0.68,
          vigColor: 'rgba(10, 11, 20, 0.74)',
          vigMid: 'rgba(10, 11, 20, 0.28)',
          drawEmblem: drawHyperionEmblem,
        });
      },
      drawBadge(ctx, W, H, unit, text, opts) {
        drawCollectorTopicBadge(ctx, W, H, unit, text, opts, '#FF4354');
      },
    },

    // 5. 光环 (Halo)
    {
      id: 'halo',
      name: '光环',
      defaults: {
        accentColor: '#D6CC8B',
        textColor: '#F6FAEE',
        highlightColor: '#66EAFF',
        font: 'serif',
        textEffect: 'glow',
        align: 'center',
        titleY: 80,
        sampleBg: 'jadeMoon',
        bottomFog: true,
        fogMode: 'dark',
        fogStrength: 86,
        fogHeight: 44,
        frameBgColor: '#0A1214',
      },
      draw(ctx, W, H, opts) {
        drawCollectorFrameLayout(ctx, W, H, opts, {
          title: '光环',
          titleScale: 0.056,
          tracking: 0.65,
          crestScale: 0.22,
          darkMetal: '#3E4622',
          whiteBias: 0.42,
          sparkColor: '#5EEBFF',
          sideDashes: true,
          vigColor: 'rgba(8, 16, 20, 0.72)',
          vigMid: 'rgba(8, 16, 20, 0.28)',
          drawEmblem: drawHaloEmblem,
        });
      },
      drawBadge(ctx, W, H, unit, text, opts) {
        drawCollectorTopicBadge(ctx, W, H, unit, text, opts, '#5EEBFF');
      },
    },

    // 5. 战斗机甲 (BattleTech / MechWarrior)
    {
      id: 'battletech',
      name: '战斗机甲',
      defaults: {
        accentColor: '#F09042',
        textColor: '#FFF6EE',
        highlightColor: '#FFC75C',
        font: 'serif',
        textEffect: 'glow',
        align: 'center',
        titleY: 80,
        sampleBg: 'eclipse',
        bottomFog: true,
        fogMode: 'dark',
        fogStrength: 86,
        fogHeight: 44,
        frameBgColor: '#120E0B',
      },
      draw(ctx, W, H, opts) {
        drawCollectorFrameLayout(ctx, W, H, opts, {
          title: '战斗机甲',
          titleScale: 0.05,
          tracking: 0.22,
          crestScale: 0.21,
          darkMetal: '#5A3212',
          whiteBias: 0.35,
          sparkColor: '#FFBD4A',
          sideDashes: true,
          vigColor: 'rgba(16, 11, 8, 0.74)',
          vigMid: 'rgba(16, 11, 8, 0.28)',
          drawEmblem: drawBattleTechEmblem,
        });
      },
      drawBadge(ctx, W, H, unit, text, opts) {
        drawCollectorTopicBadge(ctx, W, H, unit, text, opts, '#FF9E3D');
      },
    },

    // 7. 死亡空间 (Dead Space)
    {
      id: 'dead_space',
      name: '死亡空间',
      defaults: {
        accentColor: '#76E8FF',
        textColor: '#F0FAFC',
        highlightColor: '#56E6FF',
        font: 'serif',
        textEffect: 'glow',
        align: 'center',
        titleY: 80,
        sampleBg: 'neonRain',
        bottomFog: true,
        fogMode: 'dark',
        fogStrength: 88,
        fogHeight: 45,
        frameBgColor: '#090E12',
      },
      draw(ctx, W, H, opts) {
        drawCollectorFrameLayout(ctx, W, H, opts, {
          title: '死亡空间',
          titleScale: 0.05,
          tracking: 0.22,
          crestScale: 0.21,
          darkMetal: '#194A5A',
          whiteBias: 0.42,
          sparkColor: '#5AE8FF',
          sideDashes: true,
          glowMult: 0.75,
          vigColor: 'rgba(6, 13, 18, 0.76)',
          vigMid: 'rgba(6, 13, 18, 0.3)',
          drawEmblem: drawDeadSpaceEmblem,
        });
      },
      drawBadge(ctx, W, H, unit, text, opts) {
        drawCollectorTopicBadge(ctx, W, H, unit, text, opts, '#FF6842');
      },
    },

    // 8. 黑洞表面 (Event Horizon)
    {
      id: 'event_horizon',
      name: '黑洞表面',
      defaults: {
        accentColor: '#C8AEEB',
        textColor: '#F7F3FC',
        highlightColor: '#C285FF',
        font: 'serif',
        textEffect: 'glow',
        align: 'center',
        titleY: 80,
        sampleBg: 'eclipse',
        bottomFog: true,
        fogMode: 'dark',
        fogStrength: 88,
        fogHeight: 45,
        frameBgColor: '#0A0812',
      },
      draw(ctx, W, H, opts) {
        drawCollectorFrameLayout(ctx, W, H, opts, {
          title: '黑洞表面',
          titleScale: 0.05,
          tracking: 0.22,
          crestScale: 0.215,
          darkMetal: '#331D54',
          whiteBias: 0.5,
          sparkColor: '#C78AFF',
          glowMult: 0.76,
          vigColor: 'rgba(9, 6, 18, 0.78)',
          vigMid: 'rgba(9, 6, 18, 0.3)',
          drawEmblem: drawEventHorizonEmblem,
        });
      },
      drawBadge(ctx, W, H, unit, text, opts) {
        drawCollectorTopicBadge(ctx, W, H, unit, text, opts, '#C78AFF');
      },
    },

    // 9. 异形宇宙 (Alien Universe)
    {
      id: 'alien',
      name: '异形宇宙',
      defaults: {
        accentColor: '#9ED6B5',
        textColor: '#F0FBF4',
        highlightColor: '#76F0A8',
        font: 'serif',
        textEffect: 'glow',
        align: 'center',
        titleY: 80,
        sampleBg: 'jadeMoon',
        bottomFog: true,
        fogMode: 'dark',
        fogStrength: 88,
        fogHeight: 45,
        frameBgColor: '#09110D',
      },
      draw(ctx, W, H, opts) {
        drawCollectorFrameLayout(ctx, W, H, opts, {
          title: '异形宇宙',
          titleScale: 0.05,
          tracking: 0.22,
          crestScale: 0.205,
          darkMetal: '#1C4731',
          whiteBias: 0.44,
          sparkColor: '#6BF5A2',
          vigColor: 'rgba(6, 15, 11, 0.76)',
          vigMid: 'rgba(6, 15, 11, 0.3)',
          drawEmblem: drawAlienEmblem,
        });
      },
      drawBadge(ctx, W, H, unit, text, opts) {
        drawCollectorTopicBadge(ctx, W, H, unit, text, opts, '#6BF5A2');
      },
    },

    // 10. 机械帝国 (Machine Empire)
    {
      id: 'machine_empire',
      name: '机械帝国',
      defaults: {
        accentColor: '#C5CFD9',
        textColor: '#F4F7FA',
        highlightColor: '#FF5247',
        font: 'serif',
        textEffect: 'glow',
        align: 'center',
        titleY: 80,
        sampleBg: 'neonRain',
        bottomFog: true,
        fogMode: 'dark',
        fogStrength: 88,
        fogHeight: 45,
        frameBgColor: '#0B0E14',
      },
      draw(ctx, W, H, opts) {
        drawCollectorFrameLayout(ctx, W, H, opts, {
          title: '机械帝国',
          titleScale: 0.05,
          tracking: 0.22,
          crestScale: 0.215,
          darkMetal: '#26303D',
          whiteBias: 0.56,
          sparkColor: '#FF4B40',
          sideDashes: true,
          glowMult: 0.7,
          vigColor: 'rgba(9, 12, 18, 0.76)',
          vigMid: 'rgba(9, 12, 18, 0.3)',
          drawEmblem: drawMachineEmpireEmblem,
        });
      },
      drawBadge(ctx, W, H, unit, text, opts) {
        drawCollectorTopicBadge(ctx, W, H, unit, text, opts, '#FF4B40');
      },
    },

    // 11. 毁灭战士 (DOOM)
    {
      id: 'doom',
      name: '毁灭战士',
      defaults: {
        accentColor: '#F0533C',
        textColor: '#FFF4EE',
        highlightColor: '#FFBE55',
        font: 'serif',
        textEffect: 'glow',
        align: 'center',
        titleY: 80,
        sampleBg: 'eclipse',
        bottomFog: true,
        fogMode: 'dark',
        fogStrength: 88,
        fogHeight: 45,
        frameBgColor: '#140909',
      },
      draw(ctx, W, H, opts) {
        drawCollectorFrameLayout(ctx, W, H, opts, {
          title: '毁灭战士',
          titleScale: 0.05,
          tracking: 0.22,
          crestScale: 0.205,
          darkMetal: '#5E140E',
          whiteBias: 0.28,
          sparkColor: '#FF5638',
          glowMult: 0.78,
          vigColor: 'rgba(20, 7, 7, 0.76)',
          vigMid: 'rgba(20, 7, 7, 0.3)',
          drawEmblem: drawDoomEmblem,
        });
      },
      drawBadge(ctx, W, H, unit, text, opts) {
        drawCollectorTopicBadge(ctx, W, H, unit, text, opts, '#FF5638');
      },
    },

    // 7. 质量效应 (Mass Effect)
    {
      id: 'mass_effect',
      name: '质量效应',
      defaults: {
        accentColor: '#98C4FF',
        textColor: '#F4F8FF',
        highlightColor: '#FF594F',
        font: 'serif',
        textEffect: 'glow',
        align: 'center',
        titleY: 80,
        sampleBg: 'neonRain',
        bottomFog: true,
        fogMode: 'dark',
        fogStrength: 86,
        fogHeight: 44,
        frameBgColor: '#0A0E19',
      },
      draw(ctx, W, H, opts) {
        drawCollectorFrameLayout(ctx, W, H, opts, {
          title: '质量效应',
          titleScale: 0.05,
          tracking: 0.22,
          crestScale: 0.215,
          darkMetal: '#1B3466',
          whiteBias: 0.5,
          sparkColor: '#FF524A',
          sideDashes: true,
          vigColor: 'rgba(8, 12, 24, 0.72)',
          vigMid: 'rgba(8, 12, 24, 0.28)',
          drawEmblem: drawMassEffectEmblem,
        });
      },
      drawBadge(ctx, W, H, unit, text, opts) {
        drawCollectorTopicBadge(ctx, W, H, unit, text, opts, '#FF524A');
      },
    },

    // 13. 辐射 (Fallout)
    {
      id: 'fallout',
      name: '辐射',
      defaults: {
        accentColor: '#F0C964',
        textColor: '#FAF7EC',
        highlightColor: '#FFE066',
        font: 'serif',
        textEffect: 'glow',
        align: 'center',
        titleY: 80,
        sampleBg: 'eclipse',
        bottomFog: true,
        fogMode: 'dark',
        fogStrength: 86,
        fogHeight: 44,
        frameBgColor: '#0D1119',
      },
      draw(ctx, W, H, opts) {
        drawCollectorFrameLayout(ctx, W, H, opts, {
          title: '辐射',
          titleScale: 0.056,
          tracking: 0.65,
          crestScale: 0.21,
          darkMetal: '#26446E',
          whiteBias: 0.38,
          sparkColor: '#62B8FF',
          sideDashes: true,
          vigColor: 'rgba(10, 14, 22, 0.74)',
          vigMid: 'rgba(10, 14, 22, 0.28)',
          drawEmblem: drawFalloutEmblem,
        });
      },
      drawBadge(ctx, W, H, unit, text, opts) {
        drawCollectorTopicBadge(ctx, W, H, unit, text, opts, '#62B8FF');
      },
    },

    // 14. 克苏鲁 (Cthulhu Mythos / 不可名状深渊)
    {
      id: 'cthulhu',
      name: '克苏鲁',
      defaults: {
        accentColor: '#54DFB8',
        textColor: '#EFFAF7',
        highlightColor: '#66F5CA',
        font: 'serif',
        textEffect: 'glow',
        align: 'center',
        titleY: 80,
        sampleBg: 'jadeMoon',
        bottomFog: true,
        fogMode: 'dark',
        fogStrength: 88,
        fogHeight: 45,
        frameBgColor: '#071211',
      },
      draw(ctx, W, H, opts) {
        drawCollectorFrameLayout(ctx, W, H, opts, {
          title: '克苏鲁',
          titleScale: 0.052,
          tracking: 0.36,
          crestScale: 0.215,
          darkMetal: '#15473E',
          whiteBias: 0.38,
          sparkColor: '#FFE07A',
          glowMult: 0.78,
          vigColor: 'rgba(6, 18, 16, 0.76)',
          vigMid: 'rgba(6, 18, 16, 0.3)',
          drawEmblem: drawCthulhuEmblem,
        });
      },
      drawBadge(ctx, W, H, unit, text, opts) {
        drawCollectorTopicBadge(ctx, W, H, unit, text, opts, '#FFE07A');
      },
    },

    // 15. 三体 (Three-Body Problem / 黑暗森林)
    {
      id: 'three_body',
      name: '三体',
      defaults: {
        accentColor: '#B8D8FF',
        textColor: '#F4F8FF',
        highlightColor: '#FFCA64',
        font: 'serif',
        textEffect: 'glow',
        align: 'center',
        titleY: 80,
        sampleBg: 'eclipse',
        bottomFog: true,
        fogMode: 'dark',
        fogStrength: 86,
        fogHeight: 44,
        frameBgColor: '#090D18',
      },
      draw(ctx, W, H, opts) {
        drawCollectorFrameLayout(ctx, W, H, opts, {
          title: '三体',
          titleScale: 0.056,
          tracking: 0.65,
          crestScale: 0.22,
          darkMetal: '#1C3566',
          whiteBias: 0.56,
          sparkColor: '#FFCA64',
          sideDashes: true,
          glowMult: 0.74,
          vigColor: 'rgba(7, 11, 22, 0.74)',
          vigMid: 'rgba(7, 11, 22, 0.28)',
          drawEmblem: drawThreeBodyEmblem,
        });
      },
      drawBadge(ctx, W, H, unit, text, opts) {
        drawCollectorTopicBadge(ctx, W, H, unit, text, opts, '#FFCA64');
      },
    },

    // 16. 通用极简 (Universal Clean — No Fixed Franchise Logo)
    {
      id: 'universal_luxe',
      name: '通用极简',
      defaults: {
        accentColor: '#F5E7C8',
        textColor: '#FFFFFF',
        highlightColor: '#F3CB72',
        font: 'serif',
        textEffect: 'glow',
        align: 'center',
        titleY: 81,
        sampleBg: 'eclipse',
        bottomFog: true,
        fogMode: 'dark',
        fogStrength: 84,
        fogHeight: 44,
        frameBgColor: '#0E0F14',
      },
      draw(ctx, W, H, opts) {
        const unit = Math.min(W, H);
        const t = Math.max(4, unit * 0.008 * opts.padScale);
        const acc = opts.accentColor;

        ctx.save();
        drawJewelerThinBorder(
          ctx,
          W,
          H,
          t,
          forgedGradient(ctx, 0, 0, W, H, acc, '#3B2D18', 0.52),
          rgba(mixHex(acc, '#FFFFFF', 0.45), 0.5),
          unit * 0.0014 * opts.weightScale,
          acc,
          opts.glow * 0.55
        );
        const footY = H - t - unit * 0.032;
        const fHalf = unit * 0.14;
        drawTaperedRule(ctx, W * 0.5 - fHalf, W * 0.5 - unit * 0.018, footY, 1.3, rgba(acc, 0.55), true, false);
        drawTaperedRule(ctx, W * 0.5 + unit * 0.018, W * 0.5 + fHalf, footY, 1.3, rgba(acc, 0.55), false, true);
        drawGlint(ctx, W * 0.5, footY, unit * 0.009, '#FFF8E8', opts.glow * 0.75);
        ctx.restore();
      },
      drawBadge(ctx, W, H, unit, text, opts) {
        drawFrostedPill(ctx, W - unit * 0.052, unit * 0.06, unit, text, opts.accentColor);
      },
    },
  ];

  global.CoverFrames = {
    PALETTES,
    TEMPLATES,
    applyCoverCornerClip,
    setOnAssetReady() {},
    preloadAllFrames() {},
    getTemplate(id) {
      return TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
    },
    getSampleArtwork,
    rgba,
    mixHex,
  };
})(window);
