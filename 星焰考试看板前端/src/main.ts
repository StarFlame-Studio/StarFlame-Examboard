import { createApp } from 'vue'
import App from './App.vue'
import vuetify from './plugins/vuetify'
import './styles/mdi-subset.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/app.css'
import { applyOpenLink } from './lib/openLink'

// 从作业板跳转过来时，先应用参数（导入配置、写入时间偏移、切到 #/screen），再挂载应用
applyOpenLink()

createApp(App).use(vuetify).mount('#app')
