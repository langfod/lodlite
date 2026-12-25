'use strict';

const React = require('react');
const { connect } = require('react-redux');
const { withTranslation } = require('react-i18next');
const { FormPathItem, More, Toggle } = require('vortex-api');

const { setOption } = require('./state');

const h = React.createElement;

function Settings(props) {
  const { t, autoRun, cliPath, terrainVertexColors, onSet } = props;
  return h(
    'div',
    null,
    h(
      Toggle,
      { checked: autoRun, onToggle: (value) => onSet('autoRun', value) },
      t('Update distant LOD (lodlite) when applying changes'),
      h(
        More,
        { id: 'lodlite-autorun', name: t('Updating LOD automatically') },
        t(
          'After every deployment Vortex runs lodlite on your load order and keeps the result in a mod ' +
            'named "lodlite - Output (<profile>)", which loads after the mods whose LOD it replaces. ' +
            'When nothing changed this takes a few seconds; the first build of a large load order takes ' +
            'several minutes and Vortex waits for it. You can also run it from the mods page ("Update LOD") ' +
            'while this is off.',
        ),
      ),
    ),
    h(
      Toggle,
      { checked: terrainVertexColors, onToggle: (value) => onSet('terrainVertexColors', value) },
      t('Bake landscape vertex colors into terrain LOD'),
      h(
        More,
        { id: 'lodlite-vertex-colors', name: t('Landscape vertex colors') },
        t('Turn this off if a mod or shader disables landscape vertex colors in game.'),
      ),
    ),
    h(
      'div',
      { className: 'form-horizontal', style: { marginTop: 8 } },
      h(FormPathItem, {
        t,
        controlId: 'lodlite-cli-path',
        label: t('lodlite_cli.exe'),
        placeholder: t('Next to the extension'),
        stateKey: 'cliPath',
        value: cliPath,
        directory: false,
        extensions: ['exe'],
        onChangeValue: (key, value) => onSet(key, value),
      }),
    ),
  );
}

function mapStateToProps(state) {
  const settings = state.settings.lodlite ?? {};
  return {
    autoRun: settings.autoRun ?? false,
    cliPath: settings.cliPath ?? '',
    terrainVertexColors: settings.terrainVertexColors ?? true,
  };
}

function mapDispatchToProps(dispatch) {
  return { onSet: (key, value) => dispatch(setOption(key, value)) };
}

module.exports = withTranslation(['common', 'lodlite'])(connect(mapStateToProps, mapDispatchToProps)(Settings));
