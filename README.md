# 回声实验室

用于慢性主观性耳鸣声音偏好测试的本地 React Demo。音乐使用 Web Audio API 实时合成，可试听 12 个旋律基底，其中包括三个原创片段和九个公版古典主题节选。

## 打开 Demo

可直接在近期版本的 Chrome 或 Edge 中打开归档中的 `echo-lab.html`。页面无需安装依赖或联网。不同浏览器对本地 HTML 的存储规则可能不同。需要稳定保留记录时，请使用下方的本地开发服务器，并在测试后导出 CSV。

## 本地开发

在解压后的项目目录中运行。需要 Node.js 20.19+ 或 22.12+。

```sh
npm ci
npm run dev
```

打开终端显示的本地地址。`npm run build` 生成 `dist/` 下的静态站点。`npm run build:offline` 另生成可直接双击打开的 `dist/echo-lab.html`。

## 试听与评分

1. 在声音控制中在「旋律基底」选曲并选择乐器。标有「有录音」的曲目在单选小提琴时播放同曲的 32 秒录音选段，保留原配器和原速。实时合奏支持音程、BPM 与分轨音量。音乐和模拟音各有播放、暂停和静音控制。
2. 在单变量实验中选择一个变量并设置方案 B。选择「单件乐器音量」时，只调整指定乐器的分轨音量。录音条件下可比较有录音的旋律或音乐音量。采样条件的两组试听都使用实时演奏，以保持对照一致。方案 A 读取当前音乐参数。若建立对照时模拟音正在播放且可听，两组均用相同的模拟音设置。
3. 分别试听两组，每组为舒适度、注意力吸引程度和耳鸣感知强度打 1–10 分。每次试听从各方案所选旋律的起点开始。播放中可暂停或静音，重听按钮会恢复该方案的设置并从头开始。
4. 保存两组评分后，记录页显示参数、试听时间及评分差。CSV 每个方案占一行，含 UTC 时间和同组对照编号，采用带 BOM 的 UTF-8，并记录音乐来源、实录片段与演奏者。旧记录中缺省的旋律基底显示为「极简回旋」。音色版本 1 表示早期合成配器，版本 2 加入录音采样和组合配器，版本 3 更新了小提琴采样和快奏衔接。CSV 的「分轨音量」记录各所选乐器的音量，旧记录按原来的 100% 分轨值显示。

## 音频与数据

- `src/audio.js` 实现合成音色、节拍调度、两路增益和渐入渐出。小提琴、长笛、单簧管和木吉他使用多音高录音采样。钢琴、大提琴、竖琴和马林巴使用合成音色。采样无法解码时可回退到合成音色。合奏时按乐器数量分配增益，再分别应用每件乐器的音量。速度变化时保留旋律的播放位置，音符尾音随节拍收短。
- `src/melodies.js` 包含原创片段和公版主题的音符与节奏。固定旋律的音程设置调整伴奏。
- `src/model.js` 包含参数默认值、评分维度和 CSV 序列化。
- `src/main.jsx` 实现实验状态、评分和本地保存。记录使用当前浏览器的 localStorage，导出在浏览器内完成。
- 音乐预设为自身上限的 18%，模拟音预设 6,000 Hz 和自身上限的 8%。两路均等待手动开启。应用的数字增益上限分别为 0.095 和 0.016，实际响度取决于设备和系统音量。请从舒适的低音量开始，如有不适立即停止。本实验无医疗诊断或治疗作用。

## 新增古典主题

本次节选采用较轻的力度与简化伴奏，播放速度可在应用中调节。

- 莫扎特 G 大调第三小提琴协奏曲 K. 216，第二乐章 Adagio。[乐谱](https://urresearch.rochester.edu/institutionalPublicationPublicView.action?institutionalItemVersionId=15254)
- 小约翰·施特劳斯《蓝色多瑙河》Op. 314，第一圆舞曲主题。[作品乐谱](https://imslp.org/wiki/An_der_sch%C3%B6nen_blauen_Donau,_Op.314_(Strauss_Jr.,_Johann))
- 舒曼《梦幻曲》Op. 15 No. 7。[乐谱](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=504)
- 萨蒂《第一号吉诺佩迪》。[乐谱](https://www.mutopiaproject.org/ftp/SatieE/gymnopedie_1/gymnopedie_1-a4.pdf)

## 曲库中的小提琴录音

《蓝色多瑙河》沿用原来的旋律条目；其他三个录音曲目也在「旋律基底」中选择。各片段均由原录音截取为 32 秒，保留原演奏速度。处理包括音量匹配、淡入淡出和转码。编辑后的音频依各自对应的授权发布。

- 小约翰·施特劳斯《蓝色多瑙河》，European Archive 馆藏管弦乐录音。取自 00:00–00:32。[来源](https://commons.wikimedia.org/wiki/File:Strauss,_An_der_sch%C3%B6nen_blauen_Donau.ogg) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
- 巴赫《咏叹调》BWV 156，Carrie Rehkopf，小提琴与钢琴。取自 00:00.8–00:32.8。[来源](https://commons.wikimedia.org/wiki/File:Violinist_CARRIE_REHKOPF-BACH_ARIOSO.ogg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- 莫扎特《小提琴奏鸣曲》K. 304 第二乐章，Carrie Rehkopf，小提琴与钢琴。取自 00:14.7–00:46.7。[来源](https://commons.wikimedia.org/wiki/File:Violinist_CARRIE_REHKOPF-MOZART_SONATA_K304_2nd_mvt.ogg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- 巴赫 E 大调小提琴协奏曲 BWV 1042 慢板，Jacques Israelievitch 与 Advent Chamber Orchestra。取自 00:14–00:46，来自 Al Goldstein 收藏。[来源](https://commons.wikimedia.org/wiki/File:Bach_Emaj_Violin_Concerto_-_2._Adagio_sempre_Piano.ogg) · [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)

## 音色采样

小提琴使用 Lawrence Fritts 在爱荷华大学 Electronic Music Studios 录制的弱奏拉弓样本。其 [Musical Instrument Samples](https://theremin.music.uiowa.edu/MIS.html) 允许不受限制地使用这些录音。本站从[小提琴原始录音](https://theremin.music.uiowa.edu/MISviolin.html)中截取了 11 个音高，并做了校音、音量匹配和柔化处理。

长笛、单簧管和木吉他录音源自 [nbrosowsky/tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments/tree/622c2f1c32c8cfce4158ddc3eb26e518ddef37e5)，采样按 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 使用。该项目的[来源说明](https://github.com/nbrosowsky/tonejs-instruments/blob/622c2f1c32c8cfce4158ddc3eb26e518ddef37e5/sample-source-info.txt)标注长笛来自 VSCO 2，木吉他来自爱荷华大学 Musical Instrument Samples。本站选择了部分音高并做了截取、音量匹配、转码和播放时的音高调整。

## GitHub Pages

仓库的 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。推送到 `main` 会构建并发布 `dist/`，也可以在 **Actions** 手动运行 **Deploy Echo Lab to GitHub Pages**。站点地址可在该工作流的部署结果中查看。
