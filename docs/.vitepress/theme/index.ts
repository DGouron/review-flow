import type { Theme } from "vitepress";
import DefaultTheme from "vitepress/theme";
import { defineAsyncComponent } from "vue";
import HomePage from "./components/HomePage.vue";
import LoopVideo from "./components/LoopVideo.vue";
import "./style.css";

export default {
	extends: DefaultTheme,
	enhanceApp({ app }) {
		app.component("HomePage", HomePage);
		app.component("LoopVideo", LoopVideo);
		app.component(
			"VerdictPlayground",
			defineAsyncComponent(() => import("./components/VerdictPlayground.vue")),
		);
	},
} satisfies Theme;
