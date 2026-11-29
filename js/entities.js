window.RelayGame = window.RelayGame || {};

(function (G) {
  "use strict";

  class Particle {
    constructor(x, y, vx, vy, color, size, life, gravity) {
      this.x = x;
      this.y = y;
      this.vx = vx;
      this.vy = vy;
      this.color = color;
      this.size = size || 5;
      this.life = life || 0.45;
      this.maxLife = this.life;
      this.gravity = gravity || 0;
    }

    update(dt) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vy += this.gravity * dt;
      this.life -= dt;
    }

    draw(ctx, camX) {
      if (this.life <= 0) return;
      ctx.save();
      ctx.globalAlpha = Math.max(0, this.life / this.maxLife);
      ctx.fillStyle = this.color;
      ctx.fillRect(this.x - camX - this.size * 0.5, this.y - this.size * 0.5, this.size, this.size);
      ctx.restore();
    }
  }

  class SpeechBubble {
    constructor(owner, text, duration) {
      this.owner = owner;
      this.text = text;
      this.life = duration || 2.1;
    }

    update(dt) {
      this.life -= dt;
    }

    draw(ctx, camX) {
      if (this.life <= 0 || !this.owner) return;
      const sx = this.owner.x - camX;
      const sy = (this.owner.y || G.CONST.GROUND_Y) - (this.owner.bubbleOffset || 105);

      ctx.save();
      ctx.font = "bold 13px 'Cubic11', 'Noto Sans TC', sans-serif";
      const padX = 12;
      const textW = Math.max(70, ctx.measureText(this.text).width);
      const boxW = textW + padX * 2;
      const boxH = 28;
      const bx = Math.max(8, Math.min(G.CONST.W - boxW - 8, sx - boxW * 0.5));
      const by = Math.max(46, sy - boxH);

      ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 6);
      ctx.fill();
      ctx.stroke();

      // Tail triangle
      ctx.beginPath();
      ctx.moveTo(sx - 5, by + boxH);
      ctx.lineTo(sx + 5, by + boxH);
      ctx.lineTo(sx, by + boxH + 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#0f172a";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.text, bx + boxW * 0.5, by + boxH * 0.5);
      ctx.restore();
    }
  }

  class Projectile {
    constructor(opts) {
      this.x = opts.x;
      this.y = opts.y;
      this.vx = opts.vx;
      this.vy = opts.vy || 0;
      this.fromPlayer = !!opts.fromPlayer;
      this.kind = opts.kind || "cheer";
      this.damage = opts.damage || 1;
      this.pierce = !!opts.pierce;
      this.bounce = !!opts.bounce;
      this.explosive = !!opts.explosive;
      this.knockback = !!opts.knockback;
      this.gravity = opts.gravity || 0;
      this.color = opts.color || "#fde047";
      this.life = opts.life || 2.0;
      this.radius = opts.radius || 12;
      this.hitIds = new Set();
    }

    update(dt, game) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vy += this.gravity * dt;
      if (this.bounce && this.y >= G.CONST.GROUND_Y - 10) {
        this.y = G.CONST.GROUND_Y - 10;
        this.vy = -Math.abs(this.vy) * 0.85 - 180;
      }
      if (this.kind === "hotSausage" && this.y >= G.CONST.GROUND_Y - 10) {
        this.life = 0;
        if (game && game.pickups) {
          const maxDrop = game.getDiff ? game.getDiff().boss4MaxDrop : 6;
          const activeSausages = game.pickups.filter((pk) => pk.active && pk.type === "food_sausage").length;
          if (activeSausages < maxDrop) {
            game.pickups.push(new Pickup({ type: "food_sausage", x: this.x, y: G.CONST.GROUND_Y - 16 }));
          }
        }
      }
      this.life -= dt;
    }

    draw(ctx, camX) {
      G.Sprites.drawProjectile(ctx, this, this.x - camX, this.y);
    }
  }

  class Player {
    constructor(runnerIndex) {
      this.runnerIndex = runnerIndex;
      this.runner = G.RUNNERS[runnerIndex] || G.RUNNERS[0];
      this.x = 120;
      this.y = G.CONST.GROUND_Y;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1;
      this.hp = G.CONST.MAX_HP;
      this.superCharge = 25;
      this.jumpsLeft = 2;
      this.onGround = true;

      this.dashTimer = 0;
      this.dashCooldown = 0;
      this.invulnTimer = 0;
      this.slipTimer = 0;
      this.knockbackTimer = 0;
      this.spikesTimer = 0;
      this.drinkAuraTimer = 0;
      this.superTimer = 0;
      this.fireTimer = 0;
      this.recoilTimer = 0;
      this.meleeTimer = 0;
      this.fullness = 0;
      this.fatTimer = 0;
      this.crouching = false;
      this.stunTimer = 0;
      this.standingPlatform = null;

      this.powerWeapon = null;
      this.powerAmmo = 0;
      this.afterimages = [];
      this.bubbleOffset = 104;
    }

    setRunner(runnerIndex, keepStats) {
      this.runnerIndex = runnerIndex;
      this.runner = G.RUNNERS[runnerIndex] || G.RUNNERS[0];
      this.slipTimer = 0;
      this.knockbackTimer = 0;
      this.meleeTimer = 0;
      this.fullness = 0;
      this.fatTimer = 0;
      this.crouching = false;
      this.stunTimer = 0;
      this.standingPlatform = null;
      if (!keepStats) {
        this.hp = G.CONST.MAX_HP;
        this.superCharge = 25;
        this.powerWeapon = null;
        this.powerAmmo = 0;
        this.drinkAuraTimer = 0;
        this.spikesTimer = 0;
      }
    }

    update(dt, input, stage, game) {
      if (this.invulnTimer > 0) this.invulnTimer -= dt;
      if (this.dashCooldown > 0) this.dashCooldown -= dt;
      if (this.fireTimer > 0) this.fireTimer -= dt;
      if (this.recoilTimer > 0) this.recoilTimer -= dt;
      if (this.meleeTimer > 0) this.meleeTimer -= dt;
      if (this.spikesTimer > 0) this.spikesTimer -= dt;
      if (this.drinkAuraTimer > 0) this.drinkAuraTimer -= dt;
      if (this.superTimer > 0) this.superTimer -= dt;
      if (this.stunTimer > 0) this.stunTimer -= dt;
      if (this.fatTimer > 0) {
        this.fatTimer -= dt;
        if (this.fatTimer <= 0) {
          this.fullness = 0;
          game.addBubble(this, "呼～消化完恢復苗條了！", 1.5);
        }
      }

      // Update dash afterimages
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].life -= dt;
        if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
      }

      const diff = game.getDiff ? game.getDiff() : G.DIFFICULTY.normal;
      const windForce = this.dashTimer > 0 || this.superTimer > 0 ? 0 : (stage.wind || 0) * diff.windMult;
      const isFat = this.fatTimer > 0;
      const speedMult =
        this.runner.speedMult *
        (this.spikesTimer > 0 ? 1.24 : 1) *
        (this.drinkAuraTimer > 0 ? 1.18 : 1) *
        (this.superTimer > 0 ? 1.35 : 1) *
        (isFat ? 0.74 : 1);

      this.crouching = !!(this.onGround && input.downHeld && this.slipTimer <= 0 && this.knockbackTimer <= 0 && this.stunTimer <= 0 && this.dashTimer <= 0);

      if (this.stunTimer > 0) {
        this.vx *= 0.88;
      } else if (this.knockbackTimer > 0) {
        this.knockbackTimer -= dt;
        this.vx *= 0.96;
      } else if (this.slipTimer > 0) {
        this.slipTimer -= dt;
        // Faceplant slide physics
        if (Math.random() < 0.4) game.spawnDust(this.x, this.y, 1);
        this.vx *= 0.96;
      } else if (this.dashTimer > 0) {
        this.dashTimer -= dt;
        this.vx = this.facing * G.CONST.DASH_SPEED;
        this.vy = 0;
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, life: 0.16 });
      } else {
        const moveX = input.moveX;
        if (Math.abs(moveX) > 0.12) {
          this.facing = moveX > 0 ? 1 : -1;
          this.vx = moveX * G.CONST.PLAYER_SPEED * speedMult * (this.crouching ? 0.35 : 1) + windForce;
        } else {
          this.vx = windForce * 0.55;
        }
      }

      // Jump / Double Jump
      if (input.jumpPressed && this.slipTimer <= 0 && this.knockbackTimer <= 0 && this.stunTimer <= 0 && this.jumpsLeft > 0) {
        const isFirst = this.jumpsLeft === 2;
        this.vy = isFirst ? G.CONST.JUMP_VEL : G.CONST.DOUBLE_JUMP_VEL;
        this.onGround = false;
        this.jumpsLeft--;
        G.Audio.play(isFirst ? "jump" : "doubleJump");
        game.spawnDust(this.x, this.y, 6);
      }

      // Dash (also burns fat timer!)
      if (input.dashPressed && this.dashCooldown <= 0 && this.slipTimer <= 0 && this.knockbackTimer <= 0 && this.stunTimer <= 0) {
        this.dashTimer = G.CONST.DASH_DURATION;
        this.dashCooldown = G.CONST.DASH_COOLDOWN;
        this.invulnTimer = Math.max(this.invulnTimer, 0.24);
        if (this.fatTimer > 0) {
          this.fatTimer = Math.max(0, this.fatTimer - 2.5);
        }
        G.Audio.play("dash");
        game.spawnDust(this.x, this.y, 8);
      }

      // Attack: Close-range Baton Melee OR Ranged Weapon
      if (input.shootHeld && this.fireTimer <= 0 && this.slipTimer <= 0 && this.knockbackTimer <= 0 && this.stunTimer <= 0) {
        if (input.shootPressed && this.tryMelee(game)) {
          this.fireTimer = 0.22;
        } else {
          this.shoot(game);
        }
      }

      // Super Skill
      if (input.superPressed && this.superCharge >= G.CONST.MAX_SUPER) {
        this.activateSuper(game);
      }

      // Carry player with moving platform when standing on one
      if (this.standingPlatform && this.onGround) {
        this.x += this.standingPlatform.dx || 0;
        this.y += this.standingPlatform.dy || 0;
      }

      // Physics integration
      const prevY = this.y;
      this.x += this.vx * dt;
      if (this.dashTimer <= 0) {
        this.vy = Math.min(G.CONST.MAX_FALL, this.vy + G.CONST.GRAVITY * dt);
        this.y += this.vy * dt;
      }

      this.onGround = false;
      this.standingPlatform = null;
      // Platform landing (static + Hard-mode moving platforms)
      const allPlatforms = stage.platforms.concat(game.movingPlatforms || []);
      if (this.vy >= 0 && !input.downHeld) {
        for (let i = 0; i < allPlatforms.length; i++) {
          const p = allPlatforms[i];
          if (this.x >= p.x - 12 && this.x <= p.x + p.w + 12) {
            if (prevY <= p.y + 10 && this.y >= p.y) {
              this.y = p.y;
              this.vy = 0;
              this.onGround = true;
              this.jumpsLeft = 2;
              this.standingPlatform = p;
              break;
            }
          }
        }
      }

      // Main track floor vs Hard-mode giant instant-death water pits
      const pits = game.deepPits || [];
      let overPit = false;
      for (let i = 0; i < pits.length; i++) {
        const pit = pits[i];
        if (this.x > pit.x + 18 && this.x < pit.x + pit.w - 18) {
          overPit = true;
          break;
        }
      }

      if (!overPit) {
        if (this.y >= G.CONST.GROUND_Y) {
          this.y = G.CONST.GROUND_Y;
          this.vy = 0;
          this.onGround = true;
          this.jumpsLeft = 2;
        }
      } else if (!this.onGround && this.y > G.CONST.GROUND_Y + 46) {
        // Fell deep into giant water pit -> instant death!
        this.hp = 0;
        game.spawnSparks(this.x, G.CONST.GROUND_Y + 6, "#38bdf8", 24);
        G.Audio.play("slip");
        game.addBubble(this, "🌊 噗通！掉進大水坑啦！", 2.0);
        game.triggerGameOver();
        return;
      }

      // Horizontal bounds
      const minX = game.bossLock ? game.bossLock.minX + 36 : 36;
      const maxX = game.bossLock ? game.bossLock.maxX - 36 : stage.length + 220;
      this.x = Math.max(minX, Math.min(maxX, this.x));
    }

    tryMelee(game) {
      const reach = 86;
      const inFront = (tx) => (tx - this.x) * this.facing >= -14 && (tx - this.x) * this.facing <= reach;
      let hitSomething = false;
      const meleeDmg = this.fatTimer > 0 ? 6 : 3;

      // Knock away cones & hurdles
      game.traps.forEach((tr) => {
        if (tr.active && (tr.type === "cone" || tr.type === "hurdle") && inFront(tr.x)) {
          tr.active = false;
          hitSomething = true;
          game.score += 80;
          game.spawnSparks(tr.x, G.CONST.GROUND_Y - 24, "#fde047", 10);
        }
      });

      // Deflect enemy projectiles
      for (let i = game.projectiles.length - 1; i >= 0; i--) {
        const pr = game.projectiles[i];
        if (!pr.fromPlayer && inFront(pr.x) && Math.abs(pr.y - (this.y - 45)) < 60) {
          pr.fromPlayer = true;
          pr.vx = this.facing * 520;
          pr.vy = -120;
          pr.damage = 2;
          hitSomething = true;
          game.spawnSparks(pr.x, pr.y, "#38bdf8", 8);
        }
      }

      // Strike & push enemies
      game.enemies.forEach((en) => {
        if (en.active && !en.calmed && inFront(en.x) && Math.abs(en.y - this.y) < 75) {
          en.x += this.facing * 52;
          en.hit(meleeDmg, game);
          hitSomething = true;
        }
      });

      // Strike boss
      if (game.boss && game.boss.active && game.boss.state !== "defeated" && inFront(game.boss.x)) {
        game.boss.hit(meleeDmg, game);
        hitSomething = true;
      }

      if (hitSomething) {
        this.meleeTimer = 0.22;
        G.Audio.play("hit");
        if (G.VFX) G.VFX.spawn("hitSlash", this.x + this.facing * 44, this.y - 46, { dir: this.facing, scale: this.fatTimer > 0 ? 1.4 : 1 });
        game.showTip("melee");
      }
      return hitSomething;
    }

    shoot(game) {
      this.recoilTimer = 0.08;
      const muzzleX = this.x + this.facing * 30;
      const muzzleY = this.y - 46;
      const isFat = this.fatTimer > 0;

      if (this.powerWeapon && this.powerAmmo > 0) {
        const w = G.WEAPONS[this.powerWeapon] || G.WEAPONS.W;
        this.fireTimer = w.cooldown;
        this.powerAmmo--;
        if (this.powerWeapon === "W" || this.powerWeapon === "H") {
          G.Audio.play("shoot");
          game.projectiles.push(
            new Projectile({
              x: muzzleX,
              y: muzzleY + (Math.random() * 10 - 5),
              vx: this.facing * 790,
              vy: Math.random() * 44 - 22,
              fromPlayer: true,
              kind: "water",
              damage: w.damage
            })
          );
        } else if (this.powerWeapon === "D") {
          G.Audio.play("shoot");
          game.projectiles.push(
            new Projectile({
              x: muzzleX,
              y: muzzleY,
              vx: this.facing * 560,
              vy: -130,
              gravity: 920,
              bounce: true,
              fromPlayer: true,
              kind: isFat ? "giantBowling" : "dodgeball",
              damage: isFat ? 6 : w.damage,
              radius: isFat ? 26 : 14,
              pierce: isFat,
              knockback: isFat,
              life: 1.7
            })
          );
        } else if (this.powerWeapon === "M" || this.powerWeapon === "S" || this.powerWeapon === "L") {
          G.Audio.play("shootLaser");
          game.projectiles.push(
            new Projectile({
              x: muzzleX,
              y: muzzleY,
              vx: this.facing * 680,
              fromPlayer: true,
              kind: "sonic",
              damage: w.damage,
              radius: 26,
              pierce: true,
              knockback: true,
              life: 0.75
            })
          );
        } else if (this.powerWeapon === "B") {
          G.Audio.play("shoot");
          game.projectiles.push(
            new Projectile({
              x: muzzleX,
              y: muzzleY - 8,
              vx: this.facing * 430,
              vy: -360,
              gravity: 980,
              explosive: true,
              fromPlayer: true,
              kind: "baseball",
              damage: w.damage,
              life: 1.8
            })
          );
        }
        if (this.powerAmmo <= 0) this.powerWeapon = null;
        return;
      }

      // Runner signature weapon
      const rk = this.runner.weaponKey;
      this.fireTimer = this.runner.fireCooldown;
      G.Audio.play(rk === "rainbow" ? "shootLaser" : "shoot");

      if (rk === "dodgeball" || isFat) {
        game.projectiles.push(
          new Projectile({
            x: muzzleX,
            y: muzzleY,
            vx: this.facing * 540,
            vy: -140,
            gravity: 950,
            bounce: true,
            fromPlayer: true,
            kind: isFat ? "giantBowling" : "dodgeball",
            damage: isFat ? 5 : 2,
            radius: isFat ? 26 : 12,
            pierce: isFat,
            knockback: isFat,
            life: 1.6
          })
        );
      } else if (rk === "rainbow") {
        game.projectiles.push(
          new Projectile({
            x: muzzleX,
            y: muzzleY,
            vx: this.facing * 760,
            fromPlayer: true,
            kind: "rainbow",
            damage: 2,
            pierce: true
          })
        );
      } else {
        game.projectiles.push(
          new Projectile({
            x: muzzleX,
            y: muzzleY,
            vx: this.facing * 700,
            fromPlayer: true,
            kind: rk,
            damage: 1
          })
        );
      }
    }

    activateSuper(game) {
      this.superCharge = 0;
      this.invulnTimer = 4.9;
      G.Audio.play("super");
      game.screenShake = 0.25;
      game.crowdMood = "cheer";
      game.crowdMoodTimer = 4.5;
      game.superCinematic = {
        timer: 2.1,
        maxTimer: 2.1,
        runnerIndex: this.runnerIndex,
        title: this.runner.superName,
        portraitKey: this.runner.portraitKey || this.runner.spriteKey,
        onEnd: () => {
          if (game.state === "PLAYING" || game.state === "BOSS_FIGHT") {
            this.triggerSuperBurst(game);
          }
        }
      };
      game.addBubble(this, `${this.runner.superName}！`, 2.2);
    }

    triggerSuperBurst(game) {
      this.superTimer = 2.8;
      this.invulnTimer = Math.max(this.invulnTimer, 3.2);
      game.screenShake = 0.48;
      game.crowdMood = "panic";
      game.crowdMoodTimer = 3.2;

      // Runner-specific visual projectile spectacle across the screen
      if (G.VFX) {
        G.VFX.spawn("shockwave", this.x, this.y - 10, { color: "#fde047", scale: 1.5 });
        G.VFX.spawn("healBloom", this.x, this.y, { scale: 1.4 });
      }
      if (this.runnerIndex === 0) {
        // Leg 1: Sonic speed waves + 6-frame sonic fan burst
        if (G.VFX) {
          G.VFX.spawn("p1SonicFan", this.x + this.facing * 95, this.y - 46, { dir: this.facing, life: 0.75, scale: 1.15 });
        }
        for (let k = -2; k <= 2; k++) {
          game.projectiles.push(
            new Projectile({
              x: this.x + 20,
              y: this.y - 45 + k * 22,
              vx: this.facing * 950,
              vy: k * 35,
              fromPlayer: true,
              kind: "superWave",
              damage: 5,
              pierce: true,
              life: 1.1
            })
          );
        }
      } else if (this.runnerIndex === 1) {
        // Leg 2: Sweeping emerald tornadoes
        for (let k = 0; k < 4; k++) {
          if (G.VFX) G.VFX.spawn("whirlwind", game.camX + 160 + k * 210, G.CONST.GROUND_Y - 12, { scale: 1.3 });
          game.projectiles.push(
            new Projectile({
              x: game.camX + 120 + k * 210,
              y: G.CONST.GROUND_Y - 50,
              vx: 380,
              fromPlayer: true,
              kind: "superTornado",
              damage: 5,
              pierce: true,
              life: 1.4
            })
          );
        }
      } else if (this.runnerIndex === 2) {
        // Leg 3: Raining flaming dodgeballs + impact explosions!
        for (let k = 0; k < 12; k++) {
          if (G.VFX && k % 3 === 0) {
            G.VFX.spawn("p3DodgeImpact", game.camX + 120 + k * 75, G.CONST.GROUND_Y - 12, { scale: 1.0, life: 0.85 });
          }
          game.projectiles.push(
            new Projectile({
              x: game.camX + 70 + k * 75,
              y: 40 + (k % 3) * 35,
              vx: (k % 2 === 0 ? 1 : -1) * 180,
              vy: 140,
              gravity: 950,
              bounce: true,
              fromPlayer: true,
              kind: "superDodgeball",
              damage: 4,
              radius: 22,
              life: 1.8
            })
          );
        }
      } else {
        // Leg 4: Massive full-screen rainbow cheer beams + vertical rainbow pillars!
        if (G.VFX) {
          G.VFX.spawn("rainbowBeam", this.x + 20, this.y - 45, { scale: 1.4 });
          for (let k = 0; k < 3; k++) {
            G.VFX.spawn("p4RainbowPillar", game.camX + 200 + k * 280, G.CONST.GROUND_Y, { life: 1.05, scale: 1.1 });
          }
        }
        for (let k = 0; k < 5; k++) {
          game.projectiles.push(
            new Projectile({
              x: this.x,
              y: 120 + k * 70,
              vx: 980,
              fromPlayer: true,
              kind: "rainbow",
              damage: 6,
              pierce: true,
              life: 1.1
            })
          );
        }
      }

      // Clean all puddles & damage all on-screen enemies + boss
      game.cleanScreenBySuper();
    }

    takeDamage(dmg, game, reasonText, launchBack) {
      if (this.invulnTimer > 0) return false;
      this.hp = Math.max(0, this.hp - dmg);
      this.invulnTimer = game.getDiff ? game.getDiff().invulnTime : G.CONST.INVULN_TIME;
      game.screenShake = 0.28;
      game.crowdMood = "panic";
      game.crowdMoodTimer = 2.4;
      if (launchBack) {
        this.knockbackTimer = 0.42;
        this.vy = -340;
        this.vx = -this.facing * 260;
      }
      G.Audio.play("hurt");
      if (reasonText) game.addBubble(this, reasonText, 1.8);
      if (this.hp <= 0) {
        game.triggerGameOver();
      }
      return true;
    }

    draw(ctx, camX, t) {
      // Draw dash afterimages
      this.afterimages.forEach((a) => {
        ctx.save();
        ctx.globalAlpha = a.life * 2.4;
        G.Sprites.drawRunner(ctx, this.runnerIndex, a.x - camX, a.y, a.facing, "dash", t, {});
        ctx.restore();
      });

      let state = "idle";
      if (this.knockbackTimer > 0) state = "knockback";
      else if (this.slipTimer > 0) state = "slip";
      else if (this.dashTimer > 0) state = "dash";
      else if (!this.onGround) state = "jump";
      else if (Math.abs(this.vx) > 25) state = "run";

      G.Sprites.drawRunner(ctx, this.runnerIndex, this.x - camX, this.y, this.facing, state, t, {
        hurtFlash: this.invulnTimer > 0 && this.superTimer <= 0,
        recoil: this.recoilTimer > 0,
        melee: this.meleeTimer > 0,
        hasSpikes: this.spikesTimer > 0,
        drinkAura: this.drinkAuraTimer > 0,
        isFat: this.fatTimer > 0,
        superAura: this.superTimer > 0,
        crouching: this.crouching,
        stunned: this.stunTimer > 0
      });
    }
  }

  class Enemy {
    constructor(spec, idx) {
      this.id = idx;
      this.type = spec.type;
      this.x = spec.x;
      this.y = spec.type === "balloon" ? G.CONST.GROUND_Y : (spec.y || G.CONST.GROUND_Y);
      this.baseY = this.y;
      this.facing = -1;
      this.hp = spec.type === "rhino" ? 4 : spec.type === "balloon" ? 3 : 2;
      this.active = true;
      this.calmed = false;
      this.startled = false;
      this.hurtFlash = 0;
      this.shootTimer = 1.6 + (idx % 3) * 0.5;
      this.bubbleOffset = 94;
    }

    update(dt, player, game) {
      if (!this.active) return;
      if (this.hurtFlash > 0) this.hurtFlash -= dt;

      const dist = player.x - this.x;
      if (this.calmed) {
        // Happily runs off-screen once calmed/reminded
        this.facing = 1;
        this.x += 230 * dt;
        if (this.x - game.camX > G.CONST.W + 120) this.active = false;
        return;
      }

      if (Math.abs(dist) > 850) return;

      const diff = game.getDiff ? game.getDiff() : G.DIFFICULTY.normal;
      const prevX = this.x;
      if (this.type === "rhino") {
        this.facing = dist < 0 ? -1 : 1;
        const speed = (Math.abs(dist) < 340 ? 185 : 85) * diff.enemySpeedMult;
        this.x += this.facing * speed * dt;
      } else if (this.type === "dog") {
        this.facing = dist < 0 ? -1 : 1;
        this.x += this.facing * 145 * diff.enemySpeedMult * dt;
      } else if (this.type === "phone") {
        this.x -= 48 * diff.enemySpeedMult * dt;
      } else if (this.type === "balloon") {
        // Stone-throwing gremlin on track
        this.facing = dist < 0 ? -1 : 1;
        this.x += this.facing * 26 * diff.enemySpeedMult * dt;
        this.shootTimer -= dt;
        if (this.shootTimer <= 0 && Math.abs(dist) < 480) {
          this.shootTimer = diff.stoneCooldown;
          for (let s = 0; s < diff.stoneCount; s++) {
            game.projectiles.push(
              new Projectile({
                x: this.x + this.facing * 18,
                y: this.y - 44,
                vx: this.facing * (240 + s * 75),
                vy: -320 - s * 45,
                gravity: 780,
                fromPlayer: false,
                color: "#94a3b8",
                life: 2.2
              })
            );
          }
        }
      }

      // Prevent ground enemies from walking onto Hard-mode giant water pits
      const pits = game.deepPits || [];
      for (let pi = 0; pi < pits.length; pi++) {
        const pit = pits[pi];
        if (this.x > pit.x - 16 && this.x < pit.x + pit.w + 16) {
          this.x = prevX;
          break;
        }
      }

      // Collision with player
      const hitW = this.type === "rhino" ? 34 : 26;
      const hitH = 64;
      if (Math.abs(player.x - this.x) < hitW && Math.abs((player.y - 36) - (this.y - hitH * 0.5)) < hitH * 0.6) {
        const contactDmg = diff.enemyDamage;
        if (this.type === "rhino") {
          player.takeDamage(Math.max(2, contactDmg), game, "被犀牛撞飛！", true);
        } else if (this.type === "dog") {
          player.takeDamage(contactDmg, game, "哇！校狗跑進跑道了！");
          game.showTip("dog");
        } else if (this.type === "phone") {
          player.takeDamage(contactDmg, game, "看路啊同學！");
          game.showTip("phone");
        } else {
          player.takeDamage(contactDmg, game, "被亂丟石頭怪砸到了！", true);
        }
      }
    }

    hit(dmg, game) {
      if (this.calmed || !this.active) return;
      this.hp -= dmg;
      this.hurtFlash = 0.14;
      G.Audio.play("hit");
      game.spawnSparks(this.x, this.y - 36, "#fde047", 5);

        if (this.hp <= 0) {
          game.player.superCharge = Math.min(G.CONST.MAX_SUPER, game.player.superCharge + 14);
          if (game.addScore) game.addScore(150); else game.score += 150;
        if (this.type === "dog") {
          this.calmed = true;
          G.Audio.play("calm");
          game.addBubble(this, "冷靜下來了～♥", 1.5);
          game.showTip("dog");
        } else if (this.type === "phone") {
          this.calmed = true;
          this.startled = true;
          G.Audio.play("calm");
          game.addBubble(this, "啊！我馬上讓開！", 1.5);
          game.showTip("phone");
        } else {
          this.active = false;
          game.spawnSparks(this.x, this.y - 36, "#fb923c", 12);
        }
      }
    }

    draw(ctx, camX, t) {
      if (!this.active) return;
      const sx = this.x - camX;
      if (sx < -100 || sx > G.CONST.W + 100) return;
      G.Sprites.drawEnemy(ctx, this, sx, this.y, t);
    }
  }

  class Trap {
    constructor(spec) {
      this.type = spec.type;
      this.x = spec.x;
      this.w = spec.w || 72;
      this.active = true;
      this.cooldown = 0;
    }

    update(dt, player, game) {
      if (!this.active) return;
      if (this.cooldown > 0) this.cooldown -= dt;

      if (this.type === "wind") {
        if (Math.abs(player.x - this.x) < this.w * 0.5 && player.dashTimer <= 0 && player.superTimer <= 0) {
          player.x -= 95 * dt;
          if (this.cooldown <= 0) {
            this.cooldown = 4.5;
            game.showTip("wind");
          }
        }
        return;
      }

      if (this.type === "sandpit") {
        if (player.onGround && Math.abs(player.x - this.x) < this.w * 0.48 && player.y >= G.CONST.GROUND_Y - 4) {
          player.x -= player.vx * 0.42 * dt;
        }
        return;
      }

      if (this.cooldown > 0) return;

      const onFloor = player.y >= G.CONST.GROUND_Y - 16;
      if (this.type === "puddle" && onFloor && Math.abs(player.x - this.x) < 36) {
        if (player.spikesTimer > 0 || player.invulnTimer > 0) return;
        this.cooldown = 1.6;
        player.slipTimer = 0.68;
        player.vx = player.facing * 280;
        player.takeDamage(1, game, "咦…踩到積水臉著地大滑行！");
        G.Audio.play("slip");
        game.showTip("puddle");
      } else if (this.type === "shoelace" && onFloor && Math.abs(player.x - this.x) < 30) {
        if (player.invulnTimer > 0) return;
        this.cooldown = 1.8;
        player.slipTimer = 0.62;
        player.vx = player.facing * 240;
        player.takeDamage(1, game, "啊！踩到小石頭撲街滑出去啦！");
        G.Audio.play("slip");
        game.showTip("shoelace");
      } else if ((this.type === "hurdle" || this.type === "cone") && player.y >= G.CONST.GROUND_Y - 38 && Math.abs(player.x - this.x) < 22) {
        if (player.invulnTimer > 0) return;
        this.cooldown = 1.4;
        player.takeDamage(1, game, this.type === "hurdle" ? "撞到跨欄架了！" : "踢到三角錐了！");
        game.showTip("hurdle");
      }
    }

    draw(ctx, camX, t) {
      if (!this.active) return;
      const sx = this.x - camX;
      if (sx < -200 || sx > G.CONST.W + 200) return;
      G.Sprites.drawTrap(ctx, this, sx, G.CONST.GROUND_Y, t);
    }
  }

  class Pickup {
    constructor(spec) {
      this.type = spec.type;
      this.x = spec.x;
      this.y = spec.y || 390;
      this.active = true;
    }

    update(player, game) {
      if (!this.active) return;
      if (Math.abs(player.x - this.x) < 36 && Math.abs((player.y - 42) - this.y) < 48) {
        this.active = false;
        G.Audio.play("pickup");
        game.spawnSparks(this.x, this.y, "#fde047", 10);

        const diff = game.getDiff ? game.getDiff() : G.DIFFICULTY.normal;
        if (this.type.startsWith("weapon_")) {
          const code = this.type.split("_")[1];
          const w = G.WEAPONS[code] || G.WEAPONS.W;
          player.powerWeapon = code;
          player.powerAmmo = w.ammo;
          game.addBubble(player, `裝備「${w.label}」！`, 1.8);
          game.showTip("powerup");
        } else if (this.type === "drink" || this.type === "iced_supau") {
          player.hp = Math.min(G.CONST.MAX_HP, player.hp + (this.type === "iced_supau" ? diff.supauHeal : diff.drinkHeal));
          player.drinkAuraTimer = 4.2;
          game.crowdMood = "cheer";
          game.crowdMoodTimer = 2.6;
          if (G.VFX) G.VFX.spawn("healBloom", player.x, player.y, { scale: 1.2 });
          game.addBubble(player, this.type === "iced_supau" ? "冰鎮舒跑！全身發光爆氣！" : "喝完運動飲料！全身爆氣衝啊！", 1.9);
          game.showTip("drinkAura");
        } else if (this.type === "golden_baton") {
          player.superCharge = Math.min(G.CONST.MAX_SUPER, player.superCharge + 55);
          player.invulnTimer = Math.max(player.invulnTimer, 3.0);
          player.spikesTimer = Math.max(player.spikesTimer, 5.0);
          if (game.addScore) game.addScore(500); else game.score += 500;
          game.addBubble(player, "黃金接力棒！無敵加速＋絕招暴漲！", 2.0);
        } else if (this.type.startsWith("food_")) {
          player.hp = Math.min(G.CONST.MAX_HP, player.hp + 1);
          player.fullness++;
          if (player.fullness >= diff.fatThreshold) {
            player.fatTimer = 10.0;
            player.fullness = 0;
            game.crowdMood = "panic";
            game.crowdMoodTimer = 2.4;
            game.addBubble(player, "吃太飽變胖啦！滾動保齡球模式！", 2.2);
            game.showTip("fatMode");
          } else {
            const label = this.type === "food_sausage" ? "大腸包小腸" : this.type === "food_boba" ? "珍奶" : "香雞排";
            game.addBubble(player, `好香的${label}！（飽足 ${player.fullness}/${diff.fatThreshold}）`, 1.5);
          }
        } else if (this.type === "jelly") {
          player.superCharge = Math.min(G.CONST.MAX_SUPER, player.superCharge + 45);
          game.addBubble(player, "能量補充！絕招快滿了！", 1.6);
        } else if (this.type === "spikes") {
          player.spikesTimer = 8.0;
          game.addBubble(player, "換上防滑釘鞋！衝呀！", 1.8);
        }
      }
    }

    draw(ctx, camX, t) {
      if (!this.active) return;
      const sx = this.x - camX;
      if (sx < -50 || sx > G.CONST.W + 50) return;
      G.Sprites.drawPickup(ctx, this, sx, this.y, t);
    }
  }

  class Boss {
    constructor(stage, lockMaxX, diff) {
      const d = diff || G.DIFFICULTY.normal;
      this.spriteKey = stage.bossKey;
      this.name = stage.bossName;
      this.maxHp = Math.round(stage.bossHp * d.bossHpMult);
      this.hp = this.maxHp;
      this.defeatQuote = stage.bossDefeatQuote;

      this.x = lockMaxX - 160;
      this.y = this.spriteKey === "boss_3" ? G.CONST.GROUND_Y - 120 : G.CONST.GROUND_Y;
      this.baseY = this.y;
      this.facing = -1;
      this.state = "idle"; // "idle" | "charge" | "telegraph" | "attack" | "defeated"
      this.timer = 1.4;
      this.hurtFlash = 0;
      this.defeatTimer = 0;
      this.flashTelegraphTimer = 0;
      this.burstRemaining = 0;
      this.burstCooldown = 0;
      this.active = true;
      this.bubbleOffset = 180;
    }

    update(dt, player, game) {
      if (!this.active) return;
      if (this.hurtFlash > 0) this.hurtFlash -= dt;

      if (this.state === "defeated") {
        this.defeatTimer -= dt;
        if (this.defeatTimer <= 0) {
          this.active = false;
        }
        return;
      }

      this.facing = player.x < this.x ? -1 : 1;
      this.timer -= dt;

      const minX = game.bossLock.minX + 90;
      const maxX = game.bossLock.maxX - 90;
      const diff = game.getDiff ? game.getDiff() : G.DIFFICULTY.normal;

      // Boss 4 rapid sausage burst tick
      if (this.burstRemaining > 0) {
        this.burstCooldown -= dt;
        if (this.burstCooldown <= 0) {
          this.burstRemaining--;
          this.burstCooldown = diff.boss4Cooldown;
          game.projectiles.push(
            new Projectile({
              x: this.x + this.facing * 40,
              y: this.y - 78,
              vx: this.facing * (300 + Math.random() * 90),
              vy: -110 + Math.random() * 70,
              gravity: 480,
              fromPlayer: false,
              kind: "hotSausage",
              life: 2.6
            })
          );
        }
      }

      if (this.state === "idle") {
        // Gentle patrol
        this.x += Math.sin(game.time * 2) * 70 * dt;
        if (this.spriteKey === "boss_3") {
          this.y = this.baseY + Math.sin(game.time * 3) * 28;
        }
        if (this.timer <= 0) {
          if (this.spriteKey === "boss_1") {
            if (Math.random() < 0.45) {
              this.state = "charge";
              this.timer = 1.05;
              this.chargeDir = this.facing;
            } else {
              this.state = "telegraph";
              this.flashTelegraphTimer = diff.boss1Telegraph;
              this.timer = diff.boss1Telegraph;
              game.addBubble(this, "📸 超頻閃光燈聚光！快蹲下或背對！", 1.1);
            }
          } else if (Math.random() < 0.45 && this.spriteKey !== "boss_3") {
            this.state = "charge";
            this.timer = 1.05;
            this.chargeDir = this.facing;
          } else {
            this.state = "attack";
            this.timer = 0.65;
            this.fireAttack(player, game);
          }
        }
      } else if (this.state === "telegraph") {
        this.flashTelegraphTimer -= dt;
        if (this.flashTelegraphTimer <= 0) {
          this.state = "attack";
          this.timer = 0.75;
          game.flashBlindTimer = 0.85;
          game.screenShake = 0.35;
          G.Audio.play("warning");
          const facingAway = (player.x < this.x && player.facing < 0) || (player.x >= this.x && player.facing > 0);
          if (player.crouching || facingAway || player.invulnTimer > 0 || player.superTimer > 0) {
            game.addBubble(player, "😎 成功躲過超頻閃光燈！", 1.4);
          } else {
            player.stunTimer = 1.6;
            player.takeDamage(diff.enemyDamage, game, "😵 被超頻閃光燈閃暈啦！");
          }
        }
      } else if (this.state === "charge") {
        this.x += this.chargeDir * (this.spriteKey === "boss_1" ? diff.boss1ChargeSpeed : 350) * dt;
        if (this.x < minX || this.x > maxX || this.timer <= 0) {
          this.state = "idle";
          this.timer = 1.3 * diff.bossCooldownMult;
        }
      } else if (this.state === "attack") {
        if (this.timer <= 0) {
          this.state = "idle";
          this.timer = 1.25 * diff.bossCooldownMult;
        }
      }

      this.x = Math.max(minX, Math.min(maxX, this.x));

      // Contact hurt
      if (Math.abs(player.x - this.x) < 58 && Math.abs((player.y - 42) - (this.y - 78)) < 76) {
        player.takeDamage(Math.max(2, diff.enemyDamage), game, "被大魔王震飛啦！", true);
      }
    }

    fireAttack(player, game) {
      const dx = player.x - this.x;
      const dy = (player.y - 45) - (this.y - 75);
      const len = Math.max(1, Math.hypot(dx, dy));
      const diff = game.getDiff ? game.getDiff() : G.DIFFICULTY.normal;

      if (this.spriteKey === "boss_2") {
        // Boba Pearl scatter barrage (5 Normal, 7 Hard)
        const baseAng = Math.atan2(dy, dx);
        const count = diff.boss2Pearls;
        const spread = count >= 7 ? 0.96 : 0.72;
        for (let bi = 0; bi < count; bi++) {
          const offset = -spread * 0.5 + (count > 1 ? (spread * bi) / (count - 1) : 0);
          const speed = diff.boss2Speed;
          game.projectiles.push(
            new Projectile({
              x: this.x + this.facing * 40,
              y: this.y - 80,
              vx: Math.cos(baseAng + offset) * speed,
              vy: Math.sin(baseAng + offset) * speed,
              fromPlayer: false,
              kind: "bobaPearl",
              life: 2.8
            })
          );
        }
      } else if (this.spriteKey === "boss_3") {
        // Headwind Typhoon debris volley (3 Normal, 5 Hard)
        const kinds = ["debrisCone", "debrisTarp", "debrisBranch"];
        const count = diff.boss3Debris;
        const vys = count >= 5 ? [-150, -75, 0, 75, 150] : [-105, 0, 105];
        vys.forEach((vy, ki) => {
          game.projectiles.push(
            new Projectile({
              x: this.x + this.facing * 42,
              y: this.y - 74,
              vx: this.facing * diff.boss3Speed,
              vy,
              fromPlayer: false,
              kind: kinds[ki % kinds.length],
              life: 2.8
            })
          );
        });
      } else if (this.spriteKey === "boss_4") {
        // Food Cart Vendor Uncle rapid-fire hot sausage burst (4 Normal, 7 Hard)
        this.burstRemaining = diff.boss4Burst;
        this.burstCooldown = 0;
      } else {
        // Fallback aimed shot
        game.projectiles.push(
          new Projectile({
            x: this.x + this.facing * 35,
            y: this.y - 72,
            vx: (dx / len) * 320,
            vy: (dy / len) * 320,
            fromPlayer: false,
            color: "#f43f5e",
            life: 2.6
          })
        );
      }
    }

    hit(dmg, game) {
      if (this.state === "defeated" || !this.active) return;
      this.hp = Math.max(0, this.hp - dmg);
      this.hurtFlash = 0.12;
      G.Audio.play("hit");
      game.spawnSparks(this.x, this.y - 75, "#fde047", 6);
      game.player.superCharge = Math.min(G.CONST.MAX_SUPER, game.player.superCharge + 6);

      if (this.hp <= 0) {
        this.state = "defeated";
        this.defeatTimer = 2.4;
        if (game.addScore) game.addScore(1000); else game.score += 1000;
        game.screenShake = 0.4;
        G.Audio.play("perfect");
        if (G.VFX) {
          G.VFX.spawn("explosion", this.x, this.y - 70, { color: "#fde047", scale: 1.8 });
          G.VFX.spawn("shockwave", this.x, G.CONST.GROUND_Y - 12, { color: "#f97316", scale: 1.6 });
        }
        game.addBubble(this, this.defeatQuote, 2.5);
        game.spawnSparks(this.x, this.y - 80, "#fde047", 24);
      }
    }

    draw(ctx, camX, t) {
      if (!this.active) return;
      G.Sprites.drawBoss(ctx, this, this.x - camX, this.y, t);
    }
  }

  class Captive {
    constructor(spec) {
      this.type = spec.type || "student";
      this.x = spec.x;
      this.y = G.CONST.GROUND_Y;
      this.rescued = false;
      this.active = true;
      this.runTimer = 1.6;
      this.bubbleOffset = 94;
    }

    update(dt, player, game) {
      if (!this.active) return;
      if (!this.rescued) {
        if (Math.abs(player.x - this.x) < 48 && Math.abs(player.y - this.y) < 60) {
          this.rescue(game);
        }
      } else {
        this.runTimer -= dt;
        this.x += 180 * dt;
        if (this.runTimer <= 0) this.active = false;
      }
    }

    rescue(game) {
      this.rescued = true;
      game.score += 300;
      game.crowdMood = "cheer";
      game.crowdMoodTimer = 2.6;
      G.Audio.play("calm");
      if (G.VFX) G.VFX.spawn("healBloom", this.x, this.y, { scale: 1.1 });
      game.spawnSparks(this.x, this.y - 40, "#fde047", 14);
      game.addBubble(this, "🫡 謝謝扶我！這個拿去用！", 1.8);
      game.showTip("captive");

      const rewards = ["golden_baton", "iced_supau", "weapon_M", "weapon_B"];
      const rewardType = rewards[Math.floor(Math.random() * rewards.length)];
      game.pickups.push(new Pickup({ type: rewardType, x: this.x + 28, y: G.CONST.GROUND_Y - 46 }));
    }

    draw(ctx, camX, t) {
      if (!this.active) return;
      const sx = this.x - camX;
      if (sx < -100 || sx > G.CONST.W + 100) return;
      G.Sprites.drawCaptive(ctx, this, sx, this.y, t);
    }
  }

  class DroppedBaton {
    constructor(x) {
      this.x = x;
      this.y = G.CONST.GROUND_Y - 120;
      this.vx = -220;
      this.vy = -380;
      this.active = true;
    }

    update(dt, player, game) {
      if (!this.active) return;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vy += G.CONST.GRAVITY * dt;
      if (this.y >= G.CONST.GROUND_Y - 14) {
        this.y = G.CONST.GROUND_Y - 14;
        this.vy = -Math.abs(this.vy) * 0.45;
        this.vx *= 0.65;
      }
      this.x = Math.max(80, this.x);

      if (Math.abs(player.x - this.x) < 42 && Math.abs((player.y - 32) - this.y) < 55) {
        this.active = false;
        G.Audio.play("pickup");
        game.spawnSparks(this.x, this.y, "#fde047", 18);
        game.addBubble(player, "撿回接力棒！再衝去交棒！", 1.8);
      }
    }

    draw(ctx, camX, t) {
      if (!this.active) return;
      G.Sprites.drawDroppedBaton(ctx, this, this.x - camX, this.y, t);
    }
  }

  G.Entities = {
    Particle,
    SpeechBubble,
    Projectile,
    Player,
    Enemy,
    Trap,
    Pickup,
    Boss,
    Captive,
    DroppedBaton
  };
})(window.RelayGame);
