/** 예전에는 cdn.tailwindcss.com 이 브라우저에서 매번 스타일을 만들었다. 이제 배포할 때 한 번만 만든다. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: {} },
  plugins: [],
};
