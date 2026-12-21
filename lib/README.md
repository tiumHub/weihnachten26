# Mitgelieferte Fremddateien

Beides liegt hier statt auf fremden Servern, damit die App beim ersten Öffnen nur eine Verbindung braucht.

- `jost.woff2`: Schrift Jost (SIL Open Font License 1.1), lateinische Zeichen, stufenlose Strichstärke.
- `firebase.js`: Firebase 13.5.1 (Apache-2.0), nur die Teile, die `js/db.js` benutzt. Neu bauen:

```
npm i esbuild firebase@13.5.1
npx esbuild fb.js --bundle --minify --format=esm --target=es2022 --legal-comments=none --outfile=firebase.js
```

`fb.js`:

```js
export { initializeApp } from 'firebase/app';
export { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
export { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, getDoc, deleteField, serverTimestamp, arrayUnion, arrayRemove } from 'firebase/firestore';
```
