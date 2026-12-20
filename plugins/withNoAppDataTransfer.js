// Keeps app data off other phones and out of cloud backups (security review M5).
// allowBackup=false alone does not stop Android 12+ device-to-device transfer, so this also sets
// android:dataExtractionRules to an XML that excludes everything from both cloud-backup and device-transfer,
// and android:fullBackupContent="false" for Android 11 and older.
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const RULES_NAME = 'ayoreni_data_extraction_rules';
const DOMAINS = ['root', 'file', 'database', 'sharedpref', 'external'];

function rulesXml() {
  const excludes = DOMAINS.map((d) => `    <exclude domain="${d}" path="." />`).join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
${excludes}
  </cloud-backup>
  <device-transfer>
${excludes}
  </device-transfer>
</data-extraction-rules>
`;
}

module.exports = function withNoAppDataTransfer(config) {
  config = withAndroidManifest(config, (c) => {
    const app = c.modResults.manifest.application[0];
    app.$['android:allowBackup'] = 'false';
    app.$['android:fullBackupContent'] = 'false';
    app.$['android:dataExtractionRules'] = `@xml/${RULES_NAME}`;
    return c;
  });
  return withDangerousMod(config, [
    'android',
    async (c) => {
      const dir = path.join(c.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `${RULES_NAME}.xml`), rulesXml());
      return c;
    },
  ]);
};
module.exports.rulesXml = rulesXml;
module.exports.DOMAINS = DOMAINS;
