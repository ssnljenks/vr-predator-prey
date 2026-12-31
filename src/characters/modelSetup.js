/*
 * Fixes for the GLB models in public/models, if the automatic setup gets something wrong.
 *   size: 1.1 makes it 10% bigger     turn: extra turn in degrees     lift: metres up or down
 *   bones: name them by hand, for example { armL: ['LeftArm', 'LeftForeArm', 'LeftHand'], head: 'Head' }
 *          (also armR, legL, legR and hips)
 */
export const MODEL_SETUP = {
  mouse: { size: 1, turn: 0, lift: 0, bones: {} },
  wolf: { size: 1, turn: 0, lift: 0, bones: {} },
};
