import {defineConfig,devices} from '@playwright/test';
export default defineConfig({testDir:'./tests',use:{baseURL:'http://127.0.0.1:4173',...devices['Desktop Chrome'],launchOptions:{args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']}},webServer:[
  {command:'node tests/signaling.mjs',port:9000,reuseExistingServer:!process.env.CI},
  {command:'npm run dev -- --host 127.0.0.1 --port 4173',env:{VITE_LOCAL_SIGNAL:'1'},url:'http://127.0.0.1:4173/unop2p/',reuseExistingServer:!process.env.CI}
],timeout:30000});
