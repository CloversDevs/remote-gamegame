#!/bin/zsh
# Android build script

npm i @capacitor/core
npm install -D @capacitor/cli
npm install -D @capacitor/android
npm install -D @capacitor/assets          # ← icon generator

npm run build
npx cap init meow com.example.myapp2 --web-dir=dist
npx cap add android

# create all Android (and iOS) icon assets from one 1024×1024 PNG
npx @capacitor/assets generate --android --ios \
     --iconBackgroundColorDark "#000000"

npx cap sync android
npx cap run android