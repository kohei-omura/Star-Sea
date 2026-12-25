// iPhoneアプリのプロジェクトを作る／更新する。使い方: npm install && npm run ios
import { execSync } from 'node:child_process'; import { existsSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
const sh = (c) => execSync(c, { stdio: 'inherit' }); sh('node tools/www.mjs'); if (!existsSync('ios')) sh('npx cap add ios'); else sh('npx cap sync ios');
const P = 'ios/App/App/Info.plist'; let s = readFileSync(P, 'utf8');
s = s.replace(/(<key>UISupportedInterfaceOrientations(?:~ipad)?<\/key>\s*<array>)[\s\S]*?(<\/array>)/g, (m, a, z) => `${a}\n\t\t<string>UIInterfaceOrientationPortrait</string>${a.includes('~ipad') ? '\n\t\t<string>UIInterfaceOrientationPortraitUpsideDown</string>' : ''}\n\t${z}`);   // 縦向きだけにする
const add = (k, v) => { if (!s.includes(`<key>${k}</key>`)) s = s.replace(/<\/dict>\s*<\/plist>/, `\t<key>${k}</key>\n\t${v}\n</dict>\n</plist>`); };
add('ITSAppUsesNonExemptEncryption', '<false/>'); add('UIRequiresFullScreen', '<true/>'); add('UIStatusBarHidden', '<true/>'); add('LSApplicationCategoryType', '<string>public.app-category.role-playing-games</string>');
writeFileSync(P, s); copyFileSync('icons/icon-1024.png', 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'); console.log('できました。npx cap open ios で Xcode が開きます');
