# Jalankan sekali setelah clone:  powershell -ExecutionPolicy Bypass -File skrip\pasang.ps1
# Mengaktifkan hook git repositori ini dan memeriksa identitas git.
$akar = git rev-parse --show-toplevel
Set-Location $akar
git config core.hooksPath .githooks
Write-Host "Hook git aktif:" (git config core.hooksPath)
$nama = git config user.name
$surel = git config user.email
Write-Host "Identitas git: $nama <$surel>"
if (-not $nama -or -not $surel) {
  Write-Host 'Setel dulu:  git config user.name "Nama Kamu"  dan  git config user.email "surel-github-kamu"'
}
Write-Host "Pastikan surel itu terdaftar di akun GitHub-mu supaya commit tercatat atas namamu."
