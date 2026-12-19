(function attachCharacterCameraControls(global) {
  function createPOVRig(THREE, character, name, pose) {
    const root = new THREE.Group();
    root.visible = false;

    const baseGroup = new THREE.Group();
    root.add(baseGroup);

    baseGroup.position.set(pose.position.x, pose.position.y, pose.position.z);

    const sourceArmPivot = character.weaponArmPivot;
    const armPivot = sourceArmPivot.clone(true);
    armPivot.name = `${name}-pov-arm`;
    armPivot.position.set(0, 0, 0);
    armPivot.scale.copy(character.root.scale);
    baseGroup.add(armPivot);

    const sourceToClone = new Map();
    function mapClonedNodes(source, clone) {
      sourceToClone.set(source, clone);
      source.children.forEach((child, index) => {
        mapClonedNodes(child, clone.children[index]);
      });
    }
    mapClonedNodes(sourceArmPivot, armPivot);

    armPivot.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = false;
        object.receiveShadow = false;
      }
    });

    armPivot.rotation.set(pose.rotation.x, pose.rotation.y, pose.rotation.z);

    function syncHeldItems() {
      character.rightHand.children.forEach((sourceItem) => {
        const clonedItem = sourceToClone.get(sourceItem);
        if (clonedItem) clonedItem.visible = sourceItem.visible;
      });
    }

    let walkTime = 0;
    let isSwinging = false;
    let swingElapsed = 0;
    const swingDuration = 0.12;

    function update(delta) {
      syncHeldItems();

      const isAttacking = Boolean(
        character.weaponAttackHeld ||
        character.weaponAttackRequested ||
        character.isArmsRaised
      );
      const weaponMotion = character.weaponConfig?.motion || 'arc';
      const weaponDuration = global.MinecraftWeaponMotion.durations[weaponMotion];

      if (!character.weaponConfig && isAttacking && !isSwinging) {
        isSwinging = true;
        swingElapsed = 0;
      }

      if (!character.weaponConfig && isSwinging) {
        swingElapsed += delta;
        if (swingElapsed >= swingDuration) {
          if (isAttacking) {
            swingElapsed %= swingDuration;
          } else {
            isSwinging = false;
            swingElapsed = 0;
          }
        }
      }

      const attackElapsed = character.weaponConfig
        ? character.weaponAttackElapsed
        : (isSwinging ? swingElapsed : null);
      const attackPose = attackElapsed === null
        ? { x: 0, y: 0, z: 0 }
        : global.MinecraftWeaponMotion.getPose(
          weaponMotion,
          attackElapsed / weaponDuration
        );
      const strikeProgress = THREE.MathUtils.clamp(
        attackPose.x / (weaponMotion === 'recoil' ? 0.2 : 1.13),
        0,
        1
      );

      if (character.isMoving) {
        walkTime += delta * 11;
      } else {
        walkTime = 0;
      }
      const bobX = Math.sin(walkTime) * 0.008;
      const bobY = Math.abs(Math.sin(walkTime)) * 0.008;
      const bobRotZ = Math.sin(walkTime) * 0.015;

      const swingPosX = -strikeProgress * 0.08;
      const swingPosY = -strikeProgress * 0.14;
      const swingPosZ = -strikeProgress * 0.06;
      const weaponAngle = THREE.MathUtils.degToRad(
        (character.weaponConfig?.armAngle ?? 60) - 60
      ) * 0.5;

      armPivot.rotation.set(
        pose.rotation.x + weaponAngle - attackPose.x * 0.35,
        pose.rotation.y + attackPose.y,
        pose.rotation.z + attackPose.z + bobRotZ
      );

      baseGroup.position.set(
        pose.position.x + bobX + swingPosX,
        pose.position.y + bobY + swingPosY,
        pose.position.z + swingPosZ
      );
    }

    return { root, update };
  }

  function create(options) {
    const {
      THREE,
      renderer,
      canvas,
      characters,
      collisionObstacles,
      collisionEntities,
      splitToggle,
      divider,
      crosshair,
      turnStepInput,
      onModeChange,
      onSingleDrag
    } = options;
    const splitCameras = {
      alex: new THREE.PerspectiveCamera(72, 0.5, 0.05, 1000),
      steve: new THREE.PerspectiveCamera(72, 0.5, 0.05, 1000)
    };
    const cameraControls = {
      alex: { orbitOffset: 0, pitch: 0, yaw: null },
      steve: { orbitOffset: 0, pitch: 0, yaw: null }
    };
    const turnStates = {
      alex: { direction: 0, elapsed: 0, targetYaw: null },
      steve: { direction: 0, elapsed: 0, targetYaw: null }
    };
    const repeatSeconds = 0.14;
    let splitMode = false;
    let turnStepDegrees = Number(turnStepInput?.value) || 30;
    let draggingCharacter = null;
    let draggingSingleCamera = false;
    let previousMouseX = 0;
    let previousMouseY = 0;
    let mouseDownPos = { x: 0, y: 0 };

    const basePos = { x: 0.46, y: -0.41, z: -0.28 };
    const baseRot = { x: THREE.MathUtils.degToRad(-111), y: THREE.MathUtils.degToRad(-3), z: THREE.MathUtils.degToRad(-166) };


    const initialPose = { position: basePos, rotation: baseRot };
    const povPose = {
      position: { ...initialPose.position },
      rotation: { ...initialPose.rotation }
    };

    const povRigs = {
      alex: createPOVRig(THREE, characters.alex, 'alex', povPose),
      steve: createPOVRig(THREE, characters.steve, 'steve', povPose)
    };
    splitCameras.alex.add(povRigs.alex.root);
    splitCameras.steve.add(povRigs.steve.root);

    function createPOVTuner() {
      const style = document.createElement('style');
      style.textContent = `
        .pov-tuner-toggle {
          position: fixed;
          top: 12px;
          left: 12px;
          z-index: 50;
          padding: 9px 12px;
          border: 2px solid #a48bc8;
          border-radius: 5px;
          background: rgba(22, 16, 34, 0.96);
          color: #f0e9ff;
          font: 12px system-ui, sans-serif;
          cursor: pointer;
        }
        .pov-tuner-panel {
          position: fixed;
          top: 54px;
          left: 12px;
          z-index: 50;
          width: min(360px, calc(100vw - 24px));
          max-height: min(76vh, 720px);
          overflow: auto;
          padding: 14px;
          border: 2px solid #7953a8;
          border-radius: 6px;
          background: rgba(22, 16, 34, 0.97);
          color: #f0e9ff;
          font: 13px/1.45 system-ui, sans-serif;
          box-shadow: 0 6px 18px rgba(0, 0, 0, 0.55);
        }
        .pov-tuner-panel[hidden] { display: none; }
        .pov-tuner-panel h2 { margin: 0 0 6px; font-size: 16px; }
        .pov-tuner-panel p { margin: 0 0 12px; color: #d4c9e2; }
        .pov-tuner-group { margin: 10px 0; }
        .pov-tuner-group h3 { margin: 0 0 4px; font-size: 13px; }
        .pov-tuner-row {
          display: grid;
          grid-template-columns: 24px minmax(0, 1fr) 76px;
          align-items: center;
          gap: 8px;
          min-height: 34px;
        }
        .pov-tuner-row input[type="range"] { width: 100%; }
        .pov-tuner-row input[type="number"] {
          width: 76px;
          padding: 4px;
          border: 1px solid #79658f;
          border-radius: 3px;
          background: #17131d;
          color: inherit;
          font: inherit;
        }
        .pov-tuner-actions { display: flex; gap: 8px; margin: 12px 0 8px; }
        .pov-tuner-actions button {
          flex: 1;
          padding: 7px;
          border: 1px solid #a48bc8;
          border-radius: 4px;
          background: #30243f;
          color: inherit;
          font: inherit;
          cursor: pointer;
        }
        .pov-tuner-code {
          box-sizing: border-box;
          width: 100%;
          min-height: 86px;
          resize: vertical;
          padding: 8px;
          border: 1px solid #554764;
          border-radius: 4px;
          background: #100d15;
          color: #e7dff0;
          font: 11px/1.45 ui-monospace, monospace;
        }
        .pov-tuner-status { min-height: 18px; margin: 5px 0 0 !important; }
      `;
      document.head.appendChild(style);

      const toggle = document.createElement('button');
      toggle.className = 'pov-tuner-toggle';
      toggle.type = 'button';
      toggle.textContent = 'Réglage du bras POV';
      toggle.setAttribute('aria-expanded', 'false');
      document.body.appendChild(toggle);

      const panel = document.createElement('section');
      panel.className = 'pov-tuner-panel';
      panel.hidden = true;
      panel.setAttribute('aria-label', 'Réglage du bras en vue subjective');
      panel.innerHTML = `
        <h2>Réglage du bras POV</h2>
        <p>Déplacez le bras et son orientation par rapport à la caméra. Le résultat est visible immédiatement en écran partagé. Quand la pose vous convient, copiez le code et remplacez les déclarations <code>basePos</code> et <code>baseRot</code> dans <code>shared/character-camera-controls.js</code>.</p>
        <div class="pov-tuner-controls"></div>
        <div class="pov-tuner-actions">
          <button type="button" data-action="reset">Réinitialiser</button>
          <button type="button" data-action="copy">Copier le code JS</button>
        </div>
        <textarea class="pov-tuner-code" readonly aria-label="Code JavaScript des réglages"></textarea>
        <p class="pov-tuner-status" role="status" aria-live="polite"></p>
      `;
      document.body.appendChild(panel);

      const controls = panel.querySelector('.pov-tuner-controls');
      const codeOutput = panel.querySelector('.pov-tuner-code');
      const status = panel.querySelector('.pov-tuner-status');
      const inputs = [];
      const axes = [
        { key: 'x', label: 'Droite / gauche', min: -1.5, max: 1.5, step: 0.01, degrees: false },
        { key: 'y', label: 'Haut / bas', min: -1.5, max: 0.5, step: 0.01, degrees: false },
        { key: 'z', label: 'Proche / loin', min: -2, max: 0.5, step: 0.01, degrees: false }
      ];
      const rotationAxes = [
        { key: 'x', label: 'X', min: -180, max: 180, step: 1, degrees: true },
        { key: 'y', label: 'Y', min: -180, max: 180, step: 1, degrees: true },
        { key: 'z', label: 'Z', min: -180, max: 180, step: 1, degrees: true }
      ];

      function getValue(axis, value) {
        return axis.degrees ? THREE.MathUtils.radToDeg(value) : value;
      }

      function formatValue(axis, value) {
        return getValue(axis, value).toFixed(axis.degrees ? 1 : 2);
      }

      function updateCode() {
        const formatPosition = (value) => Number(value.toFixed(4));
        const formatRotation = (value) => Number(THREE.MathUtils.radToDeg(value).toFixed(2));
        codeOutput.value = [
          `const basePos = { x: ${formatPosition(povPose.position.x)}, y: ${formatPosition(povPose.position.y)}, z: ${formatPosition(povPose.position.z)} };`,
          `const baseRot = { x: THREE.MathUtils.degToRad(${formatRotation(povPose.rotation.x)}), y: THREE.MathUtils.degToRad(${formatRotation(povPose.rotation.y)}), z: THREE.MathUtils.degToRad(${formatRotation(povPose.rotation.z)}) };`
        ].join('\n');
      }

      function syncInputs() {
        inputs.forEach(({ axis, group, range, number }) => {
          const value = povPose[group][axis.key];
          range.value = String(getValue(axis, value));
          number.value = formatValue(axis, value);
        });
        updateCode();
      }

      function addControlGroup(title, group, groupAxes) {
        const section = document.createElement('div');
        section.className = 'pov-tuner-group';
        const heading = document.createElement('h3');
        heading.textContent = title;
        section.appendChild(heading);

        groupAxes.forEach((axis) => {
          const row = document.createElement('label');
          row.className = 'pov-tuner-row';
          const name = document.createElement('span');
          name.textContent = axis.key.toUpperCase();
          name.title = axis.label;

          const range = document.createElement('input');
          range.type = 'range';
          range.min = String(axis.min);
          range.max = String(axis.max);
          range.step = String(axis.step);
          range.setAttribute('aria-label', `${title} ${axis.label}`);

          const number = document.createElement('input');
          number.type = 'number';
          number.min = String(axis.min);
          number.max = String(axis.max);
          number.step = String(axis.step);
          number.setAttribute('aria-label', `${title} ${axis.label}`);

          function changeValue(input) {
            const value = Number(input.value);
            if (!Number.isFinite(value)) return;
            povPose[group][axis.key] = axis.degrees
              ? THREE.MathUtils.degToRad(value)
              : value;
            syncInputs();
            status.textContent = splitMode
              ? 'Réglage appliqué en direct.'
              : 'Activez les caméras séparées pour voir le bras.';
          }

          range.addEventListener('input', () => changeValue(range));
          number.addEventListener('input', () => changeValue(number));
          row.append(name, range, number);
          section.appendChild(row);
          inputs.push({ axis, group, range, number });
        });
        controls.appendChild(section);
      }

      addControlGroup('Position par rapport à la caméra', 'position', axes);
      addControlGroup('Orientation du bras (degrés)', 'rotation', rotationAxes);
      syncInputs();

      toggle.addEventListener('click', () => {
        panel.hidden = !panel.hidden;
        toggle.setAttribute('aria-expanded', String(!panel.hidden));
      });

      panel.querySelector('[data-action="reset"]').addEventListener('click', () => {
        Object.assign(povPose.position, initialPose.position);
        Object.assign(povPose.rotation, initialPose.rotation);
        syncInputs();
        status.textContent = 'Valeurs initiales restaurées.';
      });

      panel.querySelector('[data-action="copy"]').addEventListener('click', async () => {
        if (!navigator.clipboard?.writeText) {
          codeOutput.focus();
          codeOutput.select();
          status.textContent = 'Copie indisponible : sélectionnez puis copiez le code ci-dessus.';
          return;
        }
        try {
          await navigator.clipboard.writeText(codeOutput.value);
          status.textContent = 'Code copié. Remplacez les deux déclarations basePos et baseRot dans shared/character-camera-controls.js.';
        } catch (error) {
          codeOutput.focus();
          codeOutput.select();
          status.textContent = 'Copie refusée par le navigateur : sélectionnez puis copiez le code ci-dessus.';
        }
      });
    }

    createPOVTuner();

    function setMode(enabled) {
      splitMode = Boolean(enabled);
      if (divider) divider.hidden = !splitMode;
      if (crosshair) crosshair.hidden = !splitMode;
      if (splitMode) {
        cameraControls.alex.pitch = 0;
        cameraControls.steve.pitch = 0;
        if (characters.alex?.root) turnStates.alex.targetYaw = characters.alex.root.rotation.y;
        if (characters.steve?.root) turnStates.steve.targetYaw = characters.steve.root.rotation.y;
      } else {
        povRigs.alex.root.visible = false;
        povRigs.steve.root.visible = false;
      }
      if (onModeChange) onModeChange(splitMode);
    }

    if (splitToggle) {
      splitToggle.checked = false;
      splitToggle.addEventListener('change', () => setMode(splitToggle.checked));
    }
    if (turnStepInput) {
      turnStepInput.addEventListener('input', () => {
        const requested = Number(turnStepInput.value);
        turnStepDegrees = Number.isFinite(requested) ? Math.min(90, Math.max(1, requested)) : 30;
        turnStepInput.value = String(turnStepDegrees);
      });
    }

    canvas.addEventListener('mousedown', (event) => {
      if (event.button !== 0) return;
      const bounds = canvas.getBoundingClientRect();
      if (splitMode) {
        draggingCharacter = event.clientX - bounds.left < bounds.width / 2 ? 'alex' : 'steve';
      } else {
        draggingSingleCamera = true;
      }
      previousMouseX = event.clientX;
      previousMouseY = event.clientY;
      mouseDownPos = { x: event.clientX, y: event.clientY };
    });
    global.addEventListener('mouseup', (event) => {
      if (splitMode && draggingCharacter) {
        const dist = Math.hypot(event.clientX - mouseDownPos.x, event.clientY - mouseDownPos.y);
        // Si c'est un simple clic (pas un drag), déclencher l'action du personnage comme dans le jeu
        if (dist < 6) {
          const charObj = characters[draggingCharacter];
          if (charObj) {
            charObj.weaponAttackHeld = true;
            charObj.weaponAttackRequested = Boolean(charObj.weaponConfig || charObj.isHoldingBlock);
            if (global.MinecraftBlockWorld?.triggerAction) {
              global.MinecraftBlockWorld.triggerAction(charObj, {
                aim: getAimRay(draggingCharacter)
              });
            }
            setTimeout(() => {
              charObj.weaponAttackHeld = false;
            }, 180);
          }
        }
      }
      draggingCharacter = null;
      draggingSingleCamera = false;
    });
    global.addEventListener('blur', () => {
      draggingCharacter = null;
      draggingSingleCamera = false;
    });
    global.addEventListener('mousemove', (event) => {
      if (splitMode && draggingCharacter) {
        const controls = cameraControls[draggingCharacter];
        const deltaX = event.clientX - previousMouseX;
        const deltaY = event.clientY - previousMouseY;
        const turnState = turnStates[draggingCharacter];
        const character = characters[draggingCharacter];
        if (turnState.targetYaw === null && character?.root) {
          turnState.targetYaw = character.root.rotation.y;
        }
        turnState.targetYaw -= deltaX * 0.005;
        controls.pitch = THREE.MathUtils.clamp(
          controls.pitch - deltaY * 0.005,
          -Math.PI / 2,
          Math.PI / 2
        );
      } else if (!splitMode && draggingSingleCamera && onSingleDrag) {
        onSingleDrag(event.clientX - previousMouseX, event.clientY - previousMouseY);
      } else {
        return;
      }
      previousMouseX = event.clientX;
      previousMouseY = event.clientY;
    });

    function move(name, input) {
      const character = characters[name];
      const otherCharacters = collisionEntities || Object.values(characters).flat();
      const speed = input.speed;
      if (splitMode) {
        const turnState = turnStates[name];
        if (turnState.targetYaw === null) turnState.targetYaw = character.root.rotation.y;
        const direction = Number(Boolean(input.left)) - Number(Boolean(input.right));
        if (!direction) {
          turnState.direction = 0;
          turnState.elapsed = 0;
        } else if (direction !== turnState.direction) {
          turnState.direction = direction;
          turnState.elapsed = 0;
          turnState.targetYaw += direction * THREE.MathUtils.degToRad(turnStepDegrees);
        } else {
          turnState.elapsed += input.delta;
          while (turnState.elapsed >= repeatSeconds) {
            turnState.elapsed -= repeatSeconds;
            turnState.targetYaw += direction * THREE.MathUtils.degToRad(turnStepDegrees);
          }
        }
        const yawDifference = Math.atan2(
          Math.sin(turnState.targetYaw - character.root.rotation.y),
          Math.cos(turnState.targetYaw - character.root.rotation.y)
        );
        character.root.rotation.y += yawDifference * (1 - Math.exp(-14 * input.delta));

        const forward = Number(Boolean(input.forward)) - Number(Boolean(input.backward));
        if (!forward) return false;
        return global.MinecraftCharacterModel.moveWithCollisions(
          character,
          Math.sin(character.root.rotation.y) * forward * speed,
          Math.cos(character.root.rotation.y) * forward * speed,
          collisionObstacles,
          otherCharacters
        );
      }

      const horizontal = Number(Boolean(input.right)) - Number(Boolean(input.left));
      const forward = Number(Boolean(input.forward)) - Number(Boolean(input.backward));
      const inputLength = Math.hypot(horizontal, forward);
      if (!inputLength) return false;
      const normalizedX = horizontal / inputLength;
      const normalizedForward = forward / inputLength;
      const orbit = input.orbit || 0;
      const directionX = normalizedX * Math.cos(orbit) - normalizedForward * Math.sin(orbit);
      const directionZ = -normalizedX * Math.sin(orbit) - normalizedForward * Math.cos(orbit);
      const moved = global.MinecraftCharacterModel.moveWithCollisions(
        character,
        directionX * speed,
        directionZ * speed,
        collisionObstacles,
        otherCharacters
      );
      character.root.rotation.y = Math.atan2(directionX, directionZ);
      return moved;
    }

    function updateSplitCamera(name, delta) {
      const character = characters[name];
      const camera = splitCameras[name];
      const controls = cameraControls[name];
      const eyeHeight = 1.55;
      const yaw = character.root.rotation.y;
      const forwardX = Math.sin(yaw);
      const forwardZ = Math.cos(yaw);

      camera.position.set(
        character.root.position.x + forwardX * 0.06,
        character.root.position.y + eyeHeight,
        character.root.position.z + forwardZ * 0.06
      );

      const cosPitch = Math.cos(controls.pitch);
      const sinPitch = Math.sin(controls.pitch);
      camera.lookAt(
        camera.position.x + forwardX * cosPitch * 10,
        camera.position.y + sinPitch * 10,
        camera.position.z + forwardZ * cosPitch * 10
      );
      return camera;
    }

    function getAimRay(name) {
      if (!splitMode || !splitCameras[name] || !characters[name]) return null;
      const camera = updateSplitCamera(name, 0);
      camera.updateMatrixWorld(true);
      return {
        origin: camera.position.clone(),
        direction: camera.getWorldDirection(new THREE.Vector3())
      };
    }

    characters.alex.getActionAim = () => getAimRay('alex');
    characters.steve.getActionAim = () => getAimRay('steve');

    function render(scene, width, height, delta) {
      if (!splitMode) {
        povRigs.alex.root.visible = false;
        povRigs.steve.root.visible = false;
        return false;
      }

      if (!splitCameras.alex.parent) scene.add(splitCameras.alex);
      if (!splitCameras.steve.parent) scene.add(splitCameras.steve);

      const leftWidth = Math.floor(width / 2);
      const views = [
        { name: 'alex', other: 'steve', x: 0, width: leftWidth },
        { name: 'steve', other: 'alex', x: leftWidth, width: width - leftWidth }
      ];

      renderer.setScissorTest(true);
      views.forEach((view) => {
        const char = characters[view.name];
        const otherChar = characters[view.other];
        const camera = splitCameras[view.name];

        const charWasVisible = char.root.visible;
        const otherWasVisible = otherChar.root.visible;

        // En mode POV : masquer le corps 3D du joueur actif pour éviter les collisions avec la caméra
        char.root.visible = false;
        // S'assurer que l'autre joueur est visible (sauf s'il a franchi le portail)
        if (!otherChar.root.userData?.enteredPortal) {
          otherChar.root.visible = true;
        }

        // Afficher uniquement le bras POV du joueur actif
        povRigs[view.name].root.visible = true;
        povRigs[view.other].root.visible = false;

        // Mise à jour de l'animation du bras POV et de l'objet tenu
        povRigs[view.name].update(delta);

        renderer.setViewport(view.x, 0, view.width, height);
        renderer.setScissor(view.x, 0, view.width, height);
        renderer.clear(true, true, true);
        camera.aspect = view.width / height;
        camera.updateProjectionMatrix();
        renderer.render(scene, updateSplitCamera(view.name, delta));

        // Rétablir la visibilité normale pour le joueur suivant
        char.root.visible = charWasVisible;
        otherChar.root.visible = otherWasVisible;
      });
      renderer.setScissorTest(false);

      povRigs.alex.root.visible = false;
      povRigs.steve.root.visible = false;
      return true;
    }

    return {
      move,
      render,
      getAimRay,
      setPitch(name, pitch) {
        cameraControls[name].pitch = THREE.MathUtils.clamp(
          pitch,
          -Math.PI / 2,
          Math.PI / 2
        );
      },
      get isSplitMode() { return splitMode; },
      get turnStepDegrees() { return turnStepDegrees; }
    };
  }

  global.MinecraftCharacterCameraControls = { create };
})(window);
