# Kapsül: Driver Updater

**Windows donanım sürücü komuta merkezi** — Resmi Windows Update (WUA) sürücü güncellemeleri, NVIDIA/AMD/Intel üretici kontrolü, `pnputil` yedekleme/geri yükleme ve geri yükleme noktası koruması.

Kapsül masaüstü uygulama ailesiyle birebir monokrom endüstriyel tasarım (`#070708` / `#FFFFFF`), `Space Grotesk` + `Outfit` + `IBM Plex Mono`, frameless titlebar, kare sembollü Komuta Merkezi, Floating Dock, `Ctrl+K` Komut Paleti, Koyu/Açık tema ve TR/EN dil desteği.

## Özellikler

- **Hibrit Sürücü Motoru:**
  - `Win32_PnPSignedDriver` & `Win32_PnPEntity` ile gerçek Windows donanım ve sürücü envanteri, eksik/hatalı (`ConfigManagerErrorCode != 0`) ve imzasız sürücü tespiti
  - Resmi **Microsoft Windows Update Agent (`Microsoft.Update.Session`)** ile bekleyen WHQL sürücü tarama, indirme ve kurulum
  - **Üretici Merkezi:** NVIDIA (DCH -> GeForce sürüm çözümleme ve resmi WHQL kontrolü), AMD, Intel, Realtek, Qualcomm ve MediaTek donanımları için resmi üretici portalları ve donanım kimliğine göre **Microsoft Update Catalog** bağlantıları
- **Önce Güvenlik & Geri Alınabilirlik:**
  - Kurulum öncesi otomatik **Windows Sistem Geri Yükleme Noktası** (`Checkpoint-Computer`)
  - Kurulum öncesi veya manuel **OEM Sürücü Yedeği** (`pnputil /export-driver`) ve tek tıkla geri yükleme (`pnputil /add-driver`)
  - **Driver Store İnceleme:** Eski/çift OEM sürücü paketlerini tespit eder ve `/force` kullanmadan güvenli şekilde temizler
  - Yonga seti, depolama (NVMe/RAID) ve firmware sürücüleri için kritik uyarı koruması
- **%100 Yerel & Gizlilik Odaklı:** Telemetri yok, hesap yok, 3. parti mirror paket yok.

## Komutlar

```powershell
npm install
npm run icons       # İkonları ve Store görsellerini yeniden üretir
npm run dev         # Vite + Electron geliştirme modu
npm run typecheck   # Sıkı TypeScript kontrolü
npm test            # Vitest birim testleri
npm run build       # Electron + Vite üretim derlemesi
npm run dist:exe    # Portable (.exe) + Setup Sihirbazı (.exe)
npm run dist:msix   # Microsoft Store (.appx)
npm run dist:all    # Portable + Setup + Store (.appx)
```

## Microsoft Store Partner Center — `runFullTrust` Açıklaması

Partner Center'da **Restricted capabilities** alanı için kısa açıklama (~440 karakter):

> Kapsül: Driver Updater uses `runFullTrust` to query Windows hardware driver status via WMI/CIM (`Win32_PnPSignedDriver`, `Win32_PnPEntity`), search and install official WHQL driver updates through the Windows Update Agent COM API (`Microsoft.Update.Session`), and back up or restore OEM drivers using built-in `pnputil.exe` and `Checkpoint-Computer` with standard Windows UAC elevation. No telemetry or third-party driver mirrors are used.
