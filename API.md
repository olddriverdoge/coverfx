# 接口文档

产物：`dist/coverfx.min.js`（单文件，无依赖，挂三个全局：`Scene2D` / `SceneRenderer` / `FxLib`）。

```html
<script src="coverfx.min.js"></script>
```

## 一、Scene2D（Canvas2D 渲染器，主路径）

```js
const s = new Scene2D(canvas);          // canvas 尺寸由 scene.json 的 canvas[0] 决定
await s.load(sceneJson, coverImageUrl, { seed: 0, shimmer: true });
s.start();                               // requestAnimationFrame 自驱
s.setAudio({ bass, mid, high, onset });  // 0~1，每次电平更新调用一次即可
```

| 方法 | 说明 |
|---|---|
| `load(scene, imgUrl, opts)` | 返回 Promise。`opts.seed` 决定元素随机分布；`opts.shimmer:false` 关掉自发光 |
| `start()` / `stop()` | 启停 rAF 循环 |
| `pause(bool)` | 暂停时钟（画面保留，不推进） |
| `setAudio(a)` | 传入 `{bass, mid, high, onset}`，内部做峰值保持与慢包络 |
| `drawAt(t)` | 手动渲染到时间 t（不依赖 rAF，离线出帧/测试用） |
| `setShimmer(bool)` / `setShimmerParams({amt,speed,size,density,twinkle})` | 自发光开关与手调参数（自动模式下不用调） |
| `setFx({...})` | 单项效果开关：`light/relight/bands/gust/contrast/elements/shimmer/shimAuto/dusk` |
| `fxOf()` / `destroy()` | 读取开关快照 / 释放 |

静态方法：`Scene2D.elements`（形状表）、`Scene2D.shimmerOf(inst)`（自发光诊断）、
`Scene2D.bandsOf(inst)`（分层覆盖率与色值）、`Scene2D.spriteOf(el,tint)`、`Scene2D.tuneDefaults`。

## 二、SceneRenderer（WebGL2 路径，可选）

同样的 `load / setAudio / draw` 契约，画面走 GPU。手机端默认用 Canvas2D，
WebGL2 可用且想省 CPU 时切过来。

## 三、FxLib（元素库）

```js
FxLib.setOn('leaf', false);           // 关掉落叶
FxLib.builtinIds();                   // 内置元素 21 种
FxLib.labelOf('leaf');                // 显示名
FxLib.snapshot() / FxLib.restore(s);  // 配置读写
FxLib.apply(layers, tag, seed);       // 把启停/自定义元素并进层列表
```

## 四、scene.json

后端对一张封面算一次（约 650ms），之后缓存复用。

```jsonc
{
  "v": "1.8",
  "canvas": [720, 720],
  "tag": "bloom",                       // 场景分类，用于元素池
  "layers": [
    {
      "id": "base", "type": "base", "src": "cover.jpg",
      "text_boxes": [[x0,y0,x1,y1]],    // 归一化文字框（OCR 结果）
      "params": {"light_x":0.48,"light_y":0.46,"relight":0.35,"subject_breath":0.10},
      "bindings": {"light_x":"0.5+0.08*a.bass","relight":"0.30+0.15*a.mid"}
    },
    {
      "id": "leaf1", "type": "particle", "element": "leaf",
      "count": 20, "motion": "fall", "region": [0,0,1,1],
      "color": [1,0.9,0.7], "params": {
        "size":0.030,"size_depth":0.014,"alpha":0.82,"alpha_far":0.46,
        "life":10,"sway":0.06,"spin":1.4
      },
      "audio": "mid"                    // 该层吃哪个频段（只影响慢包络强度）
    }
  ]
}
```

`bindings` 是只允许 `t` 与 `a.bass/a.mid/a.high/a.onset` 的表达式，用于光照这类**慢量**；
元素层不吃 bindings，避免逐拍闪烁。

## 五、接入原生音频

Android 侧把 AAudio 的输出电平算成 `{bass, mid, high, onset}` 四个 0~1 值，
每 50~70ms 通过桥调一次 `setAudio` 即可。`onset` 建议做 150ms 峰保持再送入。

## 六、许可

见 `LICENSE`：保留所有权利，商业使用需书面授权。产物与源码同一许可。