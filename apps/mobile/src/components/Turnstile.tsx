import { useEffect } from 'react'
import { View } from 'react-native'
import { WebView } from 'react-native-webview'
import { env } from '@/lib/env'
import { usePublicConfig } from '@/lib/config'

/**
 * Cloudflare Turnstile inside a WebView. Rendered only when the server has a site key configured.
 * The page is given the web origin as baseUrl so the widget's hostname check passes.
 */
export function Turnstile({ onToken }: { onToken: (token: string | null) => void }) {
  const { data } = usePublicConfig()
  const siteKey = data?.turnstileSiteKey

  useEffect(() => {
    if (data && !siteKey) onToken(null)
  }, [data, siteKey, onToken])

  if (!siteKey) return null

  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?onload=init&render=explicit" async defer></script>
<style>html,body{margin:0;background:transparent;display:flex;justify-content:center}</style></head><body><div id="w"></div>
<script>function init(){turnstile.render('#w',{sitekey:${JSON.stringify(siteKey)},theme:'light',size:'flexible',
callback:function(t){window.ReactNativeWebView.postMessage(t)},'expired-callback':function(){window.ReactNativeWebView.postMessage('')},
'error-callback':function(){window.ReactNativeWebView.postMessage('')}})}</script></body></html>`

  return (
    <View style={{ height: 70, overflow: 'hidden' }}>
      <WebView
        originWhitelist={['*']}
        source={{ html, baseUrl: env.webUrl }}
        onMessage={(e) => onToken(e.nativeEvent.data || null)}
        style={{ backgroundColor: 'transparent' }}
        scrollEnabled={false}
      />
    </View>
  )
}
