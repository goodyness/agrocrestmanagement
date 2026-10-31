const fs = require('fs');
const path = require('path');

const gradlePath = path.join(
  __dirname,
  '../node_modules/@nozbe/watermelondb/native/android/build.gradle'
);

if (fs.existsSync(gradlePath)) {
  let content = fs.readFileSync(gradlePath, 'utf8');
  if (!content.includes('buildConfig = true')) {
    content = content.replace(
      'android {',
      'android {\n    buildFeatures {\n        buildConfig = true\n    }'
    );
    fs.writeFileSync(gradlePath, content, 'utf8');
    console.log('[patch-watermelondb] Successfully patched WatermelonDB build.gradle with buildFeatures.buildConfig = true');
  } else {
    console.log('[patch-watermelondb] WatermelonDB build.gradle already patched.');
  }
} else {
  console.log('[patch-watermelondb] WatermelonDB android build.gradle not found, skipping.');
}
