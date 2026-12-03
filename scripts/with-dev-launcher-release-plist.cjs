const { withXcodeProject } = require('expo/config-plugins');

const phaseName = '[Expo Dev Launcher] Strip Local Network Keys for Release';

module.exports = (config) =>
  withXcodeProject(config, (config) => {
    const project = config.modResults;
    const targetId = project.findTargetKey(config.modRequest.projectName);
    const target = project.pbxNativeTargetSection()[targetId];
    if (!target) return config;

    const configurations =
      project.getPBXObject('XCConfigurationList')[target.buildConfigurationList];
    const buildConfigurations = project.pbxXCBuildConfigurationSection();
    for (const { value } of configurations.buildConfigurations) {
      // Preserve the React Native bundler's access to its generated bundle and assets.
      buildConfigurations[value].buildSettings.ENABLE_USER_SCRIPT_SANDBOXING = 'NO';
    }

    const phases = target.buildPhases;
    const stripPhase = phases.find(({ comment }) => comment === phaseName);
    if (!stripPhase) return config;

    // Xcode also uses embedded frameworks when generating the final Info.plist.
    phases.splice(phases.indexOf(stripPhase), 1);
    phases.push(stripPhase);

    const script = project.getPBXObject('PBXShellScriptBuildPhase')[stripPhase.value];
    const infoPlist = '"$(TARGET_BUILD_DIR)/$(INFOPLIST_PATH)"';
    script.inputPaths = [...new Set([...(script.inputPaths ?? []), infoPlist])];
    // The script edits its input in place and must run before the app is signed.
    script.alwaysOutOfDate = 1;
    return config;
  });
