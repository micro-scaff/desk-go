/**
 * 三个原生壳以同一个名称装载 DeskGo。
 */
import {
  AppRegistry
} from "react-native";

import App from "./App";
import {
  name
} from "./app.json";

AppRegistry.registerComponent(name, () => {
  return App;
});
