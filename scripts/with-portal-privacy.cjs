const fs = require('node:fs/promises');
const path = require('node:path');
const { withAndroidManifest, withDangerousMod, withInfoPlist } = require('expo/config-plugins');

const domains = ['root', 'file', 'database', 'sharedpref', 'external'];
const exclusions = (values) =>
  values.map((domain) => `<exclude domain="${domain}" path="." />`).join('\n');
const allDomains = exclusions([
  ...domains,
  'device_root',
  'device_file',
  'device_database',
  'device_sharedpref',
]);

const releaseNetwork = `<network-security-config>
  <base-config cleartextTrafficPermitted="false">
    <trust-anchors />
  </base-config>
  <domain-config>
    <domain includeSubdomains="false">app.cedserj.com.br</domain>
    <domain includeSubdomains="false">cdn.jsdelivr.net</domain>
    <domain includeSubdomains="false">cdnjs.cloudflare.com</domain>
    <domain includeSubdomains="false">cdn.datatables.net</domain>
    <domain includeSubdomains="false">code.jquery.com</domain>
    <trust-anchors><certificates src="system" /></trust-anchors>
  </domain-config>
</network-security-config>`;

// Metro and Expo Dev Client need local and development-network access.
const debugNetwork = `<network-security-config>
  <base-config cleartextTrafficPermitted="true">
    <trust-anchors><certificates src="system" /></trust-anchors>
  </base-config>
</network-security-config>`;

module.exports = function withPortalPrivacy(config) {
  config = withInfoPlist(config, (config) => {
    config.modResults.WKAppBoundDomains = ['app.cedserj.com.br'];
    return config;
  });
  config = withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application[0].$;
    application['android:fullBackupContent'] = '@xml/powercatraca_backup_rules';
    application['android:dataExtractionRules'] = '@xml/powercatraca_data_extraction_rules';
    application['android:networkSecurityConfig'] = '@xml/powercatraca_network_security';
    return config;
  });
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const variants = path.join(config.modRequest.platformProjectRoot, 'app', 'src');
      const files = {
        'main/powercatraca_backup_rules': `<full-backup-content>
${allDomains}
</full-backup-content>`,
        'main/powercatraca_data_extraction_rules': `<data-extraction-rules>
<cloud-backup>
${allDomains}
</cloud-backup>
<device-transfer>
${allDomains}
</device-transfer>
</data-extraction-rules>`,
        'main/powercatraca_network_security': releaseNetwork,
        'debug/powercatraca_network_security': debugNetwork,
      };
      for (const [file, contents] of Object.entries(files)) {
        const [variant, name] = file.split('/');
        const directory = path.join(variants, variant, 'res', 'xml');
        await fs.mkdir(directory, { recursive: true });
        await fs.writeFile(path.join(directory, name + '.xml'), contents + '\n');
      }
      return config;
    },
  ]);
};
