'use strict';
// Settings kept in Vortex's state below settings.lodlite.

const { util } = require('vortex-api');

const SET_OPTION = 'LODLITE_SET_OPTION';
const SET_PENDING = 'LODLITE_SET_PENDING';

const setOption = (key, value) => ({ type: SET_OPTION, payload: { key, value } });
// Set while lodlite has its output mod switched off for a deployment, so that the mod does not stay
// off (and lodlite with it) if Vortex stops in between; a mod the user switched off has no flag.
const setPending = (profileId, pending) => ({ type: SET_PENDING, payload: { profileId, pending } });

const reducer = {
  reducers: {
    [SET_OPTION]: (state, payload) => util.setSafe(state, [payload.key], payload.value),
    [SET_PENDING]: (state, payload) =>
      payload.pending
        ? util.setSafe(state, ['pending', payload.profileId], true)
        : util.deleteOrNop(state, ['pending', payload.profileId]),
  },
  defaults: {
    autoRun: false,
    cliPath: '',
    terrainVertexColors: true,
    pending: {},
  },
};

module.exports = { setOption, setPending, reducer };
