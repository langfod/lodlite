'use strict';
// lodlite for Vortex: brings distant LOD up to date with the load order after Vortex deployed it.
//
// The build itself is lodlite_cli, which wants the mods in priority order, the plugin list and the
// game folders. Vortex deploys by hardlinks into Data, so while the CLI runs its own output must
// not be in Data (it would be read back as an input): like FNIS Integration, the output mod is
// switched off for the deployment (will-deploy), built after it (did-deploy), then switched on and
// deployed on its own.

const fs = require('fs/promises');
const { actions, log, selectors, util } = require('vortex-api');

const build = require('./lib/build');
const inst = require('./lib/instance');
const Settings = require('./lib/Settings');
const { reducer, setOption, setPending } = require('./lib/state');

const NAME = 'lodlite';

// What the next deployment is to do for lodlite; set by will-deploy, used by did-deploy.
let session;
// A manual "Update LOD", picked up by the deployment it starts.
let manualRequest;

function autoRun(state) {
  return build.setting(state, 'autoRun', false);
}

function activeSupported(api) {
  return build.isSupported(selectors.activeGameId(api.getState()));
}

async function onWillDeploy(api, profileId) {
  session = undefined;
  const state = api.getState();
  const profile = state.persistent.profiles[profileId];
  if (profile === undefined || !build.isSupported(profile.gameId)) {
    return;
  }
  const request = manualRequest?.profileId === profileId ? manualRequest : undefined;
  manualRequest = undefined;
  if (!autoRun(state) && request === undefined) {
    return;
  }
  const modId = inst.outputModId(profile.name);
  const mod = state.persistent.mods[profile.gameId]?.[modId];
  const enabled = util.getSafe(profile, ['modState', modId, 'enabled'], false);
  const pending = util.getSafe(state, ['settings', 'lodlite', 'pending', profileId], false);
  if (mod !== undefined && !enabled && !pending && request === undefined) {
    // switched off by the user: that is how lodlite is turned off for a profile
    return;
  }
  if (mod !== undefined && enabled) {
    api.store.dispatch(setPending(profileId, true));
    api.store.dispatch(actions.setModEnabled(profileId, modId, false));
  }
  session = { profileId, modId, force: request?.force ?? false, manual: request !== undefined };
}

function reportResult(api, plan, result) {
  const logPath = build.logFile();
  if (result.killed) {
    api.sendNotification({
      type: 'info',
      title: NAME,
      message: 'LOD update skipped. The next update continues where this one stopped.',
      localize: { message: false, title: false },
    });
  } else if (result.code !== 0) {
    const tail = result.lines.slice(-8).join('\n');
    api.showErrorNotification('lodlite: the LOD update failed', `${tail}\n\nLog: ${logPath}`, {
      allowReport: false,
      id: 'lodlite-failed',
    });
  } else if (result.built || plan.manual) {
    api.sendNotification({
      type: 'success',
      title: NAME,
      message: `Distant LOD updated in ${result.seconds.toFixed(1)} s.`,
      localize: { message: false, title: false },
      actions: [{ title: 'Open log', action: () => Promise.resolve(window.api.shell.openFile(logPath)).catch(() => undefined) }],
    });
  }
  log('info', 'lodlite finished', { code: result.code, seconds: result.seconds, killed: result.killed });
}

function reportError(api, err) {
  if (err instanceof util.UserCanceled || err instanceof util.ProcessCanceled) {
    return;
  }
  if (err instanceof util.SetupError) {
    api.showErrorNotification('lodlite: the LOD update could not run', err.message, {
      allowReport: false,
      id: 'lodlite-failed',
    });
  } else {
    api.showErrorNotification('lodlite: the LOD update failed', err);
  }
}

async function onDidDeploy(api, profileId, deployment, setTitle) {
  const plan = session;
  session = undefined;
  if (plan === undefined || plan.profileId !== profileId) {
    return;
  }
  const { store } = api;
  const state = api.getState();
  const profile = state.persistent.profiles[profileId];
  if (profile === undefined) {
    return;
  }
  const gameId = profile.gameId;
  const didNeedDeployment = state.persistent.deployment.needToDeploy[gameId];

  let files = [];
  try {
    files = await build.deployedFiles(api, gameId, deployment);
    const result = await build.buildLod(api, profile, { force: plan.force, files, setTitle });
    reportResult(api, plan, result);
  } catch (err) {
    reportError(api, err);
  }

  // Back on, whatever happened: the LOD from the last successful update stays in place.
  if (api.getState().persistent.mods[gameId]?.[plan.modId] === undefined) {
    store.dispatch(setPending(profileId, false));
    return;
  }
  try {
    await build.syncOutputRules(api, profile, plan.modId, files);
    store.dispatch(actions.setModEnabled(profileId, plan.modId, true));
    store.dispatch(setPending(profileId, false));
    await api.emitAndAwait('deploy-single-mod', gameId, plan.modId);
  } catch (err) {
    reportError(api, err);
  } finally {
    if (!didNeedDeployment) {
      // the output being enabled is not a reason for another deployment
      store.dispatch(actions.setDeploymentNecessary(gameId, false));
    }
  }
}

function requestUpdate(api, force) {
  const profile = selectors.activeProfile(api.getState());
  if (profile === undefined || !build.isSupported(profile.gameId)) {
    return;
  }
  manualRequest = { profileId: profile.id, force };
  api.events.emit('deploy-mods', (err) => {
    if (err !== null && err !== undefined) {
      manualRequest = undefined;
      reportError(api, err);
    }
  });
}

function askForUpdate(api) {
  return api
    .showDialog(
      'question',
      'Update distant LOD (lodlite)',
      {
        text:
          'Vortex deploys your mods, then lodlite rebuilds the distant LOD for this profile into its ' +
          'output mod. Incremental only rebuilds what changed; a forced recheck compares every chunk again.',
      },
      [{ label: 'Cancel' }, { label: 'Incremental update' }, { label: 'Force recheck' }],
    )
    .then((result) => {
      if (result.action !== 'Cancel') {
        requestUpdate(api, result.action === 'Force recheck');
      }
    });
}

// An output mod left off by an interrupted deployment goes back on at startup.
function restorePending(api) {
  const state = api.getState();
  const pending = util.getSafe(state, ['settings', 'lodlite', 'pending'], {});
  for (const profileId of Object.keys(pending)) {
    const profile = state.persistent.profiles[profileId];
    if (profile !== undefined) {
      const modId = inst.outputModId(profile.name);
      if (state.persistent.mods[profile.gameId]?.[modId] !== undefined) {
        api.store.dispatch(actions.setModEnabled(profileId, modId, true));
      }
    }
    api.store.dispatch(setPending(profileId, false));
  }
}

async function checkSetup(api) {
  const state = api.getState();
  if (!autoRun(state) || !activeSupported(api)) {
    return undefined;
  }
  const cli = build.cliPath(state);
  try {
    await fs.access(cli);
    return undefined;
  } catch (err) {
    return {
      severity: 'warning',
      description: {
        short: 'lodlite_cli.exe not found',
        long:
          `lodlite is set to update the distant LOD automatically but ${cli} does not exist. ` +
          'Copy lodlite_cli.exe next to the extension or set its path in Settings > Interface.',
        localize: false,
      },
    };
  }
}

function init(context) {
  const { api } = context;
  context.registerReducer(['settings', 'lodlite'], reducer);
  context.registerSettings('Interface', Settings, undefined, () => activeSupported(api), 52);

  context.registerToDo(
    'lodlite',
    'settings',
    (state) => ({ gameMode: selectors.activeGameId(state), enabled: autoRun(state) }),
    'refresh',
    'Distant LOD (lodlite)',
    (props) => api.store.dispatch(setOption('autoRun', !props.enabled)),
    (props) => build.isSupported(props.gameMode),
    (t, props) => (props.enabled ? t('Yes') : t('No')),
    undefined,
  );

  context.registerAction('mod-icons', 300, 'refresh', {}, 'Update LOD', () => askForUpdate(api), () => activeSupported(api));

  context.registerTest('lodlite-setup', 'gamemode-activated', () => checkSetup(api));

  context.once(() => {
    restorePending(api);
    api.onAsync('will-deploy', (profileId) => onWillDeploy(api, profileId));
    api.onAsync('did-deploy', (profileId, deployment, setTitle) => onDidDeploy(api, profileId, deployment, setTitle));
  });

  return true;
}

module.exports = { default: init };
