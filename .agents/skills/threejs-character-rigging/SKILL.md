---
name: threejs-character-rigging
description: >-
  Build sculpted, articulated 3D characters in Three.js with hierarchical bone pivots,
  2-bone analytical IK, GSAP action timelines, and mandatory 5-state animation machines
  (idle, locomotion, action, hit/reaction, defeat). Use whenever creating or animating
  any player, enemy, or NPC in a 3D game.
---

# Three.js Procedural Character Rigging & Animation

## Hard Bans
- **Never** represent a character, enemy, or NPC with a bare sphere, cube, capsule, or triangle.
- **Never** slide a static mesh across the floor ("sliding statue"). Every character must articulate limbs, torso, head, and secondary appendages with weight.

## 1. Sculpted Multi-Part Anatomy
Assemble every character from distinct anatomical sub-meshes parented to clean joint `THREE.Group` pivots at true anatomical hinge points (never center-pivoted limbs):
- Use `RoundedBoxGeometry` (`three/examples/jsm/geometries/RoundedBoxGeometry.js`), `LatheGeometry`, `ExtrudeGeometry`, `CapsuleGeometry`, and deformed `SphereGeometry` to sculpt torsos, snouts, feathers, helmets, shoes, hands, jaws, and props.
- Offset child limb geometry by `-length * 0.5` from its parent `Group` pivot so rotating `.rotation.x / .z` swings naturally from shoulder, elbow, hip, knee, ankle, jaw, or wing root.

## 2. Two-Bone Analytical Limb IK (`solveTwoBoneIK`)
For grounded feet, first-person throwing hands, climbing wall-kicks, or soccer cleat strikes, compute exact shoulder/hip (`theta1`) and elbow/knee (`theta2`) angles from limb lengths `L1, L2` and target vector `D = clamp(|target - root|, |L1 - L2| + 1e-3, L1 + L2 - 1e-3)`:
- `cosKnee = (L1*L1 + L2*L2 - D*D) / (2 * L1 * L2)`
- `kneeAngle = Math.PI - Math.acos(clamp(cosKnee, -1, 1))`
- Combine with pole-vector plane orientation so knees bend forward and elbows bend backward naturally.

## 3. Mandatory 5-State Animation Machine
Every character rig must implement and blend between:
1. **Idle**: subtle chest breathing (`sin(t * 2.4)`), eye blink scale (`scale.y -> 0.08` every 2.5–4.5s), head look/bob, weight shift.
2. **Locomotion**: counter-rotating pelvis/shoulders, stride phase with foot lift arc, velocity-proportional forward lean (`torso.rotation.x`), secondary bounce on hair/ears/cape/satchel.
3. **Action**: 3-phase **Anticipation -> Release/Strike -> Follow-Through/Recoil** (e.g., slingshot squint & stretch, pickaxe wind-up & swing, jetpack torso recoil, frog cheek-puff & jaw-open recoil, launcher kickback) using `gsap` timelines or critically damped springs.
4. **Hit / Reaction**: immediate squash-and-stretch impulse (`scale.set(1.28, 0.74, 1.28)` conserving volume `sx * sy * sz ≈ 1`), emissive white/red hit flash, startled jump or knockback stagger.
5. **Defeat**: dramatic ragdoll tumble (`cannon-es` body or multi-axis angular velocity + floor bounce/skid), overboard flail + splash, or feather/drumstick burst.
