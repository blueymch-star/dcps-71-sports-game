window.RelayGame = window.RelayGame || {};

(function (G) {
  "use strict";

  const PALETTES = {
    morning: {
      skyTop: "#1d4ed8",
      skyBot: "#93c5fd",
      sunColor: "rgba(254, 240, 138, 0.9)",
      rayColor: "rgba(254, 249, 195, 0.14)",
      tint: "rgba(56, 189, 248, 0.04)",
      bgKey: "bg_morning"
    },
    noon: {
      skyTop: "#0284c7",
      skyBot: "#bae6fd",
      sunColor: "rgba(255, 255, 224, 0.95)",
      rayColor: "rgba(255, 255, 255, 0.12)",
      tint: "rgba(251, 191, 36, 0.05)",
      bgKey: "bg_morning"
    },
    sunset: {
      skyTop: "#4c1d95",
      skyBot: "#fb923c",
      sunColor: "rgba(253, 186, 116, 0.92)",
      rayColor: "rgba(251, 146, 60, 0.16)",
      tint: "rgba(234, 88, 12, 0.12)",
      bgKey: "bg_sunset"
    },
    finale: {
      skyTop: "#1e1b4b",
      skyBot: "#f59e0b",
      sunColor: "rgba(254, 240, 138, 0.95)",
      rayColor: "rgba(253, 224, 71, 0.18)",
      tint: "rgba(168, 85, 247, 0.08)",
      bgKey: "bg_sunset"
    }
  };

  function drawFallbackSchoolBackdrop(ctx, camX, pal) {
    const W = G.CONST.W;
    const gY = G.CONST.GROUND_Y;

    // Distant mountains
    ctx.fillStyle = "#1e5b4f";
    for (let i = -1; i < 4; i++) {
      const mx = i * 360 - ((camX * 0.12) % 360);
      ctx.beginPath();
      ctx.moveTo(mx, gY - 80);
      ctx.lineTo(mx + 180, gY - 250);
      ctx.lineTo(mx + 380, gY - 80);
      ctx.closePath();
      ctx.fill();
    }

    // Taiwanese Elementary School buildings
    const bStep = 420;
    const offset = -((camX * 0.3) % bStep);
    for (let x = offset - bStep; x < W + bStep; x += bStep) {
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(x + 20, gY - 245, 360, 195);
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(x + 20, gY - 252, 360, 10);
      // Water towers on roof
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(x + 55, gY - 292, 34, 40);
      ctx.fillRect(x + 310, gY - 292, 34, 40);
      // Windows
      ctx.fillStyle = "#38bdf8";
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 5; col++) {
          ctx.fillRect(x + 48 + col * 64, gY - 220 + row * 68, 42, 32);
        }
      }
      // 71st Anniversary Banner
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(x + 125, gY - 178, 150, 22);
      ctx.fillStyle = "#fde047";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("大庄國小 71 週年校慶", x + 200, gY - 163);
    }
  }

  G.Background = {
    draw(ctx, stage, camX, time, bossLock, crowdMood, extra) {
      const W = G.CONST.W;
      const H = G.CONST.H;
      const gY = G.CONST.GROUND_Y;
      const pal = PALETTES[stage.timeOfDay] || PALETTES.morning;
      const mood = crowdMood || "normal";

      // Layer 0: Sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, gY);
      skyGrad.addColorStop(0, pal.skyTop);
      skyGrad.addColorStop(1, pal.skyBot);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, gY);

      // Sun / Glow
      ctx.save();
      const sunX = W * 0.78 - (camX * 0.02);
      const sunY = stage.timeOfDay === "sunset" || stage.timeOfDay === "finale" ? 135 : 88;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 110);
      sunGlow.addColorStop(0, pal.sunColor);
      sunGlow.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Layer 1 & 2: Seamless Panoramic Parallax School Backdrop
      const stageBgs = ["bg_far_sky", "bg_mid_school", "bg_stadium_morning", "bg_mid_count"];
      const chosenKey = stageBgs[stage.id] || pal.bgKey;
      const bgImg = G.Assets.images[chosenKey] || G.Assets.images[pal.bgKey];
      const horizonY = gY - 32;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        const drawH = horizonY;
        const drawW = Math.max(W, Math.round(bgImg.naturalWidth * (drawH / bgImg.naturalHeight)));
        const scroll = ((camX * 0.34) % drawW + drawW) % drawW;
        const tileIndex = Math.floor((camX * 0.34) / drawW);
        for (let k = -1; k <= 1; k++) {
          const drawX = k * drawW - scroll;
          if (drawX + drawW < 0 || drawX > W) continue;
          const flip = (tileIndex + k) % 2 !== 0;
          ctx.save();
          if (flip) {
            ctx.translate(drawX + drawW, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(bgImg, 0, 0, drawW, drawH);
          } else {
            ctx.drawImage(bgImg, drawX, 0, drawW, drawH);
          }
          ctx.restore();
        }
        // Subtle atmospheric depth haze for HD-2D separation
        ctx.fillStyle = pal.tint;
        ctx.fillRect(0, 0, W, horizonY);
      } else {
        drawFallbackSchoolBackdrop(ctx, camX, pal);
      }

      // Layer 3: Midground Sports-Day Festival Pennants & Distance Markers (parallax 0.65)
      const flagStep = 140;
      const flagOff = -(((camX * 0.65) % flagStep + flagStep) % flagStep);
      const pennantColors = ["#ef4444", "#fde047", "#38bdf8", "#22c55e", "#f97316"];
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 44);
      ctx.lineTo(W, 44);
      ctx.stroke();
      for (let x = flagOff - flagStep, idx = 0; x < W + flagStep; x += 36, idx++) {
        ctx.fillStyle = pennantColors[idx % pennantColors.length];
        ctx.beginPath();
        ctx.moveTo(x, 44);
        ctx.lineTo(x + 24, 44);
        ctx.lineTo(x + 12 + Math.sin(time * 5 + idx) * 3, 66);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Midground Dynamic Cheer Squad & Carnival Tents reacting to battle (parallax 0.68)
      const b1Img = G.Assets.images.crowd_b1;
      const b2Img = G.Assets.images.crowd_b2;
      const b3Img = G.Assets.images.crowd_b3;
      const b4Img = G.Assets.images.crowd_b4;
      const crowdReady =
        (b1Img && b1Img.complete && b1Img.naturalWidth > 0) ||
        (b2Img && b2Img.complete && b2Img.naturalWidth > 0) ||
        (b3Img && b3Img.complete && b3Img.naturalWidth > 0);

      const crowdStep = 230;
      const worldCrowdScroll = camX * 0.68;
      const firstGroupIdx = Math.floor((worldCrowdScroll - crowdStep) / crowdStep);
      const lastGroupIdx = Math.ceil((worldCrowdScroll + W + crowdStep) / crowdStep);
      const crowdBaseY = gY - 22;
      const fleeTime = (extra && extra.crowdFlee) || 0;
      const isFleeing = fleeTime > 0;

      for (let gi = firstGroupIdx; gi <= lastGroupIdx; gi++) {
        const cx = gi * crowdStep - worldCrowdScroll;
        const absGi = Math.abs(gi);
        const zoneProgress = Math.max(0, Math.min(1, (gi * crowdStep) / Math.max(1, stage.length * 0.68)));
        const isStartOrCurve = zoneProgress < 0.36 || absGi % 5 === 1;

        // Carnival tent canopy in fair/podium sections
        if (!isStartOrCurve && absGi % 2 === 0) {
          const tentBounce = mood === "cheer"
            ? Math.abs(Math.sin(time * 9 + gi)) * 4
            : mood === "panic"
              ? Math.sin(time * 28 + gi) * 2
              : 0;
          ctx.save();
          ctx.translate(cx - 26, gY - 32 - tentBounce);
          ctx.fillStyle = absGi % 4 === 0 ? "#ef4444" : "#3b82f6";
          ctx.beginPath();
          ctx.moveTo(-24, -28);
          ctx.lineTo(0, -45);
          ctx.lineTo(24, -28);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(-18, -28, 36, 4);
          ctx.fillStyle = "#cbd5e1";
          ctx.fillRect(-18, -24, 3, 24);
          ctx.fillRect(15, -24, 3, 24);
          ctx.restore();
        }

        if (crowdReady) {
          // 4 spectators per group: mix zone-specific b2 (students) or b3 (parents/grandparents/coach) with b1 (reacting crowd)
          const slots = isStartOrCurve ? 4 : 3;
          for (let m = 0; m < slots; m++) {
            const seed = absGi * 7 + m * 3;
            const basePx = cx + (isStartOrCurve ? -12 + m * 48 : 8 + m * 56);
            const fleeSpeed = 270 + (seed % 5) * 32;
            const px = isFleeing ? basePx - fleeTime * fleeSpeed : basePx;
            if (px < -80 || px > W + 80) continue;

            // Decide which sheet: always include b1 characters so panic mode shows dramatic row-1 reactions everywhere!
            let sheetImg = b1Img;
            let col = seed % 5;
            let row = 0;
            if (mood === "panic" || isFleeing) {
              // In panic / Boss-flee mode, lean heavily on b1 row 1 (shocked/head-clutching) or shake/flee b2/b3
              if (m % 2 === 0 || !b2Img || !b3Img) {
                sheetImg = b1Img;
                col = seed % 5;
                row = 1;
              } else {
                sheetImg = isStartOrCurve ? b2Img : b3Img;
                col = isStartOrCurve ? (seed % 6) : (seed % 5);
                row = 0;
              }
            } else {
              if (m % 3 === 0 && b1Img && b1Img.complete && b1Img.naturalWidth > 0) {
                sheetImg = b1Img;
                col = seed % 5;
                row = 0;
              } else if (isStartOrCurve && b2Img && b2Img.complete && b2Img.naturalWidth > 0) {
                sheetImg = b2Img;
                col = seed % 6;
                row = 0;
              } else if (b3Img && b3Img.complete && b3Img.naturalWidth > 0) {
                sheetImg = b3Img;
                col = seed % 5;
                row = 0;
              }
            }

            if (!sheetImg || !sheetImg.complete || sheetImg.naturalWidth <= 0) continue;
            const cellW = 160;
            const cellH = 180;
            const drawH = sheetImg === b3Img ? 82 : 76;
            const drawW = Math.round(drawH * (cellW / cellH));

            // 2-frame rhythmic Squash & Stretch + jump/shake/flee sprint
            const beatRate = isFleeing ? 18.0 : mood === "cheer" ? 8.5 : mood === "panic" ? 16.0 : 4.2;
            const beatFrame = Math.floor(time * beatRate + seed * 0.35) % 2;
            const jump = isFleeing
              ? Math.abs(Math.sin(time * 24 + seed)) * 8
              : mood === "cheer"
                ? Math.abs(Math.sin(time * 10 + seed)) * 8
                : mood === "panic"
                  ? Math.abs(Math.sin(time * 22 + seed)) * 5
                  : (beatFrame ? 2 : 0);
            const shakeX = isFleeing
              ? 0
              : mood === "panic"
                ? Math.sin(time * 38 + seed * 1.7) * 2.5
                : 0;
            const sxScale = (mood === "panic" || isFleeing)
              ? (beatFrame ? 1.04 : 0.96)
              : (beatFrame ? 0.97 : 1.03);
            const syScale = (mood === "panic" || isFleeing)
              ? (beatFrame ? 0.95 : 1.05)
              : (beatFrame ? 1.035 : 0.975);
            const flipX = isFleeing
              ? -1
              : (mood === "normal" && (seed % 4 === 3) ? -1 : 1);

            ctx.save();
            ctx.translate(px + shakeX, crowdBaseY - jump);
            if (isFleeing) ctx.rotate(-0.14);
            ctx.scale(flipX * sxScale, syScale);
            ctx.drawImage(
              sheetImg,
              col * cellW, row * cellH, cellW, cellH,
              -drawW / 2, -drawH, drawW, drawH
            );
            ctx.restore();
          }
        } else {
          // Fallback procedural spectators if sprite sheets haven't finished loading
          const shirtColors = ["#f43f5e", "#38bdf8", "#facc15", "#22c55e"];
          for (let m = 0; m < 3; m++) {
            const basePx = cx + 18 + m * 16;
            const px = isFleeing ? basePx - fleeTime * 290 : basePx;
            if (px < -40 || px > W + 40) continue;
            const jump = mood === "cheer" ? Math.abs(Math.sin(time * 12 + gi + m)) * 10 : (mood === "panic" || isFleeing) ? Math.abs(Math.sin(time * 20 + m)) * 5 : Math.abs(Math.sin(time * 4 + gi + m)) * 3;
            const shakeX = mood === "panic" && !isFleeing ? Math.sin(time * 32 + m * 2) * 3 : 0;
            ctx.save();
            ctx.translate(px + shakeX, gY - 32 - jump);
            ctx.fillStyle = shirtColors[(absGi + m) % shirtColors.length];
            ctx.fillRect(-5, -16, 10, 12);
            ctx.fillStyle = "#fed7aa";
            ctx.fillRect(-4, -24, 8, 8);
            ctx.restore();
          }
        }

        // Foreground Props Layer (b4): placed IN FRONT of spectators & on the back edge of the purple track
        if (b4Img && b4Img.complete && b4Img.naturalWidth > 0) {
          const propCellW = 200;
          const propCellH = 200;
          const propBaseY = gY - 20;
          // Alternating props: 0 = barriers, 1 = taiko drum, 2 = red flame flag, 3 = blue star flag
          const propPattern = isStartOrCurve ? [0, 2, 3] : [1, 0, 2];
          const propCol = propPattern[absGi % propPattern.length];
          const propH = propCol === 0 ? 52 : propCol === 1 ? 64 : 86;
          const propW = propH;
          const propX = cx + (propCol === 0 ? 56 : 118);
          const propShake = mood === "panic" ? Math.sin(time * 30 + gi) * 1.8 : 0;
          const propBounce = mood === "cheer" && propCol === 1 ? Math.abs(Math.sin(time * 10 + gi)) * 3 : 0;
          const propSway = (propCol >= 2) ? Math.sin(time * (mood === "cheer" ? 7 : 3.2) + gi) * 0.04 : 0;

          ctx.save();
          ctx.translate(propX + propShake, propBaseY - propBounce);
          if (propSway) ctx.rotate(propSway);
          ctx.drawImage(
            b4Img,
            propCol * propCellW, 0, propCellW, propCellH,
            -propW / 2, -propH, propW, propH
          );
          ctx.restore();
        }

        // Battle-reactive comic speech bubble (hide once crowd has fled off-screen)
        const bubbleX = isFleeing ? cx + 46 - fleeTime * 290 : cx + 46;
        if (mood !== "normal" && absGi % 2 === 1 && bubbleX > -60 && bubbleX < W + 60) {
          const cheerLines = ["加油！衝啊！", "大庄必勝！", "跑快一點！"];
          const panicLines = isFleeing
            ? ["快逃啊！！", "Boss來了！！", "救命啊！！"]
            : ["哇啊啊！！", "怪獸來了！", "好強的光束！"];
          const line = (mood === "panic" || isFleeing)
            ? panicLines[absGi % panicLines.length]
            : cheerLines[absGi % cheerLines.length];
          ctx.save();
          ctx.font = "bold 12px 'Cubic11', 'Noto Sans TC', sans-serif";
          ctx.textAlign = "center";
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 3;
          const by = gY - 108 - Math.sin(time * 7 + gi) * 3;
          ctx.strokeText(line, bubbleX, by);
          ctx.fillStyle = (mood === "panic" || isFleeing) ? "#fca5a5" : "#fef08a";
          ctx.fillText(line, bubbleX, by);
          ctx.restore();
        }
      }

      // Track distance markers (100m, 200m, 300m)
      const markers = [
        { x: Math.floor(stage.length * 0.25), label: "100m" },
        { x: Math.floor(stage.length * 0.5), label: "200m" },
        { x: Math.floor(stage.length * 0.75), label: "300m" }
      ];
      markers.forEach((m) => {
        const sx = m.x - camX;
        if (sx < -60 || sx > W + 60) return;
        ctx.save();
        ctx.fillStyle = "#475569";
        ctx.fillRect(sx - 3, gY - 54, 6, 54);
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(sx - 24, gY - 72, 48, 22);
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2;
        ctx.strokeRect(sx - 24, gY - 72, 48, 22);
        ctx.fillStyle = "#fde047";
        ctx.font = "bold 12px monospace";
        ctx.textAlign = "center";
        ctx.fillText(m.label, sx, gY - 57);
        ctx.restore();
      });

      // Layer 4: Elevated Track Platforms
      stage.platforms.forEach((p) => {
        const sx = p.x - camX;
        if (sx + p.w < -20 || sx > W + 20) return;
        ctx.save();
        ctx.fillStyle = "#9a3412";
        ctx.fillRect(sx, p.y, p.w, 16);
        ctx.fillStyle = "#22c55e";
        ctx.fillRect(sx, p.y, p.w, 5);
        ctx.strokeStyle = "#431407";
        ctx.lineWidth = 2;
        ctx.strokeRect(sx, p.y, p.w, 16);
        // Brick joints
        ctx.fillStyle = "#431407";
        for (let bx = sx + 24; bx < sx + p.w - 6; bx += 24) {
          ctx.fillRect(bx, p.y + 5, 2, 11);
        }
        ctx.restore();
      });

      // Foreground Violet Running Track & Brick Cross-Section
      const trackImg = G.Assets.images.ground_track;
      if (trackImg && trackImg.complete && trackImg.naturalWidth > 0) {
        const trackY = gY - 34;
        const trackH = H - trackY;
        const trackW = Math.round(trackImg.naturalWidth * (trackH / trackImg.naturalHeight));
        const startX = -((camX % trackW + trackW) % trackW);
        for (let gx = startX; gx < W + trackW; gx += trackW) {
          ctx.drawImage(trackImg, gx, trackY, trackW, trackH);
        }
      } else {
        ctx.save();
        ctx.fillStyle = "#9a3412";
        ctx.fillRect(0, gY, W, H - gY);

        // Green grass trim + white track line
        ctx.fillStyle = "#22c55e";
        ctx.fillRect(0, gY, W, 8);
        ctx.fillStyle = "#dcfce7";
        ctx.fillRect(0, gY + 8, W, 3);

        // Tiled brick blocks scrolling with camX
        const tileW = 46;
        const tileH = 42;
        const startX = -((camX % tileW + tileW) % tileW);
        for (let gx = startX; gx < W + tileW; gx += tileW) {
          for (let gy = gY + 12, row = 0; gy < H; gy += tileH, row++) {
            ctx.fillStyle = (row + Math.floor((gx + camX) / tileW)) % 2 === 0 ? "#b45309" : "#92400e";
            ctx.fillRect(gx + 1, gy + 1, tileW - 2, tileH - 2);
            // Bevel highlight
            ctx.fillStyle = "rgba(255,255,255,0.12)";
            ctx.fillRect(gx + 2, gy + 2, tileW - 4, 4);
            ctx.fillStyle = "rgba(0,0,0,0.22)";
            ctx.fillRect(gx + 2, gy + tileH - 5, tileW - 4, 3);
          }
        }
        ctx.restore();
      }

      // Hard-Mode Giant Instant-Death Water Pits cutting through the track
      const deepPits = (extra && extra.deepPits) || [];
      const pitImg = G.Assets.images.deep_pit;
      const pitReady = pitImg && pitImg.complete && pitImg.naturalWidth > 0;
      deepPits.forEach((pit) => {
        const sx = pit.x - camX;
        if (sx + pit.w < -40 || sx > W + 40) return;
        const cutTop = gY - 34;
        const waterTop = gY - 12;
        ctx.save();
        if (pitReady) {
          ctx.drawImage(pitImg, sx - 24, cutTop, pit.w + 48, H - cutTop);
          // Subtle animated foam sparkle overlay so water feels alive
          ctx.fillStyle = "rgba(224, 242, 254, 0.72)";
          for (let wx = sx + 14; wx < sx + pit.w - 18; wx += 26) {
            const wy = waterTop + 4 + Math.sin(time * 6 + wx * 0.08) * 3;
            ctx.fillRect(wx, wy, 10, 3);
          }
        } else {
          // Sunken dark trench cavity
          const trenchGrad = ctx.createLinearGradient(0, cutTop, 0, H);
          trenchGrad.addColorStop(0, "#0f172a");
          trenchGrad.addColorStop(0.3, "#082f49");
          trenchGrad.addColorStop(1, "#020617");
          ctx.fillStyle = trenchGrad;
          ctx.fillRect(sx, cutTop, pit.w, H - cutTop);

          // Animated deep water fill
          const waterGrad = ctx.createLinearGradient(0, waterTop, 0, H);
          waterGrad.addColorStop(0, "#0284c7");
          waterGrad.addColorStop(0.45, "#0369a1");
          waterGrad.addColorStop(1, "#0c4a6e");
          ctx.fillStyle = waterGrad;
          ctx.fillRect(sx + 6, waterTop, pit.w - 12, H - waterTop);

          // Oscillating foam wave crests on surface
          ctx.fillStyle = "#bae6fd";
          for (let wx = sx + 10; wx < sx + pit.w - 18; wx += 18) {
            const wy = waterTop + Math.sin(time * 6 + wx * 0.08) * 3;
            ctx.fillRect(wx, wy, 12, 4);
          }
          // Rising water bubbles inside pit
          ctx.fillStyle = "rgba(186, 230, 253, 0.55)";
          for (let bi = 0; bi < 6; bi++) {
            const bx = sx + 20 + ((bi * 57) % Math.max(24, pit.w - 40));
            const by = H - 10 - (((time * 42 + bi * 23) % Math.max(20, H - waterTop - 16)));
            ctx.fillRect(bx, by, 5, 5);
          }

          // Yellow/Black hazard stripe curbs on both cut edges
          [sx, sx + pit.w - 10].forEach((cx) => {
            ctx.fillStyle = "#facc15";
            ctx.fillRect(cx, cutTop, 10, H - cutTop);
            ctx.fillStyle = "#0f172a";
            for (let sy = cutTop + 4; sy < H; sy += 16) {
              ctx.fillRect(cx, sy, 10, 7);
            }
          });
        }

        // Left-edge pixel warning sign
        ctx.fillStyle = "#7f1d1d";
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2;
        ctx.fillRect(sx - 28, cutTop - 26, 68, 20);
        ctx.strokeRect(sx - 28, cutTop - 26, 68, 20);
        ctx.fillStyle = "#fde047";
        ctx.font = "bold 10px 'Cubic11', 'Noto Sans TC', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("⚠️ 深水坑", sx + 6, cutTop - 12);
        ctx.restore();
      });

      // Hard-Mode Hovering Moving Platforms (drawn above track & deep pits so they never clip behind the curb)
      const movingPlatforms = (extra && extra.movingPlatforms) || [];
      const mpImg = G.Assets.images.moving_platform;
      const mpReady = mpImg && mpImg.complete && mpImg.naturalWidth > 0;
      movingPlatforms.forEach((p) => {
        const sx = p.x - camX;
        if (sx + p.w < -30 || sx > W + 30) return;
        ctx.save();
        if (mpReady) {
          const dw = p.w + 12;
          const dh = dw * (mpImg.naturalHeight / mpImg.naturalWidth);
          ctx.drawImage(mpImg, sx - 6, p.y - 6, dw, dh);
        } else {
          const flicker = 0.65 + 0.35 * Math.sin(time * 20 + (p.phase || 0));
          [sx + 18, sx + p.w - 18].forEach((tx) => {
            ctx.fillStyle = `rgba(56, 189, 248, ${0.75 * flicker})`;
            ctx.beginPath();
            ctx.moveTo(tx - 10, p.y + 18);
            ctx.lineTo(tx + 10, p.y + 18);
            ctx.lineTo(tx, p.y + 32 + 6 * flicker);
            ctx.closePath();
            ctx.fill();
          });
          ctx.fillStyle = "#d97706";
          ctx.fillRect(sx, p.y, p.w, 18);
          ctx.fillStyle = "#fde047";
          ctx.fillRect(sx, p.y, p.w, 5);
          ctx.fillStyle = "#ea580c";
          for (let bx = sx + 8; bx < sx + p.w - 12; bx += 20) {
            ctx.fillRect(bx, p.y + 7, 10, 7);
          }
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 2.5;
          ctx.strokeRect(sx, p.y, p.w, 18);
          ctx.fillStyle = "#0f172a";
          ctx.font = "bold 11px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(p.moveAxis === "y" ? "↕" : "↔", sx + p.w * 0.5, p.y + 14);
        }
        ctx.restore();
      });

      // Boss Arena Lock Pillars (like reference video)
      if (bossLock) {
        const leftX = bossLock.minX - camX;
        const rightX = bossLock.maxX - camX;
        [leftX, rightX - 24].forEach((px) => {
          ctx.save();
          ctx.fillStyle = "#991b1b";
          ctx.fillRect(px, 60, 24, gY - 60);
          ctx.fillStyle = "#22c55e";
          for (let py = 75; py < gY - 20; py += 44) {
            ctx.fillRect(px + 2, py, 20, 12);
            ctx.fillStyle = "#f43f5e";
            ctx.fillRect(px + 8, py + 3, 7, 6);
            ctx.fillStyle = "#22c55e";
          }
          ctx.strokeStyle = "#450a0a";
          ctx.lineWidth = 2;
          ctx.strokeRect(px, 60, 24, gY - 60);
          ctx.restore();
        });
      }

      // HD-2D Post-Lighting: Diagonal Sun God Rays + Vignette
      ctx.save();
      ctx.fillStyle = pal.rayColor;
      for (let r = 0; r < 4; r++) {
        const rx = 120 + r * 240 - ((camX * 0.08) % 240);
        ctx.beginPath();
        ctx.moveTo(rx, 0);
        ctx.lineTo(rx + 85, 0);
        ctx.lineTo(rx - 90, gY);
        ctx.lineTo(rx - 175, gY);
        ctx.closePath();
        ctx.fill();
      }

      const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.3, W * 0.5, H * 0.5, W * 0.68);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(2, 6, 23, 0.34)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  };
})(window.RelayGame);
