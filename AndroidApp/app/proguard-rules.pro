# A interface JavaScript nativa é chamada por nome a partir do WebView.
# O projeto não ativa minificação no build Release; estas regras ficam como referência
# para evitar renomeação caso a minificação seja habilitada futuramente.
-keepclassmembers class br.com.csl.superligafc.MainActivity$AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
