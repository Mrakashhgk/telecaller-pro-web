# Telecaller Pro Web (v1.0.0) — Complete Offline-First PWA

## 🚀 Local Testing (Python http.server)
ES6 Modules (`type="module"`) और Service Worker को चलाने के लिए HTTP server ज़रूरी है (`file://` पर नहीं चलेगा):
```bash
cd telecaller-pro-web
python3 -m http.server 8080
```
अब ब्राउज़र में `http://localhost:8080` खोलें।

## 📱 Phone में PWA कैसे Install करें?
- **Android (Chrome):** ऐप खोलें → ऊपर `Install` बटन या Chrome Menu (`⋮`) → **"Install app" / "Add to Home screen"** दबाएँ।
- **iPhone (Safari):** Safari में खोलें → Share बटन (`⬆️`) → **"Add to Home Screen"** चुनें।

## 🌐 GitHub Pages पर Deploy कैसे करें?
1. GitHub पर नया public repository बनाएँ (जैसे `telecaller-pro-web`)।
2. इस ZIP की सभी फ़ाइलें repository के root में upload/push करें।
3. **Settings → Pages → Source: `Deploy from a branch` → Branch: `main` / `(root)`** चुनकर Save करें।
4. 1 मिनट में `https://<username>.github.io/telecaller-pro-web/` लाइव हो जाएगा।

## ⚡ Netlify पर Deploy (Drag & Drop)
1. [app.netlify.com](https://app.netlify.com) पर लॉगिन करें।
2. **Sites → Add new site → Deploy manually** खोलें।
3. पूरे `telecaller-pro-web` फ़ोल्डर को ड्रैग-एंड-ड्रॉप करें — तुरंत HTTPS PWA लिंक मिल जाएगा।

## 🔗 Custom Domain कैसे जोड़ें?
- **Netlify:** Site Settings → Domain Management → Add custom domain → अपने Domain Registrar में दिया गया CNAME/A रिकॉर्ड अपडेट करें (SSL अपने-आप चालू हो जाएगा)।
- **GitHub Pages:** Settings → Pages → Custom domain में अपना डोमेन डालें और DNS में `A` रिकॉर्ड (`185.199.108.153`) सेट करें।
