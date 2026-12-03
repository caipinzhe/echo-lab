# 回声实验室

用于慢性主观性耳鸣声音偏好测试的本地 React Demo。音乐使用 Web Audio API 实时演奏，可试听三个原创片段、九个公版古典主题和四段演奏录音，其中《蓝色多瑙河》有两种播放方式。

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

1. 点「听一小段」播放预览并展开设置。可以换乐器、换一段旋律、试听三种和声，或用「慢一点」「快一点」调整速度。具体 BPM 在「速度设置详情」中。标有「有录音」的曲目单选小提琴时会播放 32 秒的原速录音。音乐和模拟音都可以单独播放、暂停和静音。
2. 在「听听这两段有什么不同」里选要改的一项。第一段使用当前设置，第二段只调整选定的一项。用乐器采样对比时，两段均使用实时演奏。用演奏录音对比时，可调整旋律或声音大小。若模拟音当时正在播放且可听，两段会使用相同的模拟音设置。
3. 分别试听两段，再回答每段下面的三个问题。可打 1–10 分，耳鸣感受也可选「说不清」或「不适用」。还能选填「我选了哪段」和「我想在什么时候用」。
4. 「我的试听记录」显示分数、偏好和试听设置。「下载表格」导出 CSV，每段占一行，含 UTC 时间、同次对比编号、精确 BPM 和播放参数。耳鸣特殊回答按文字导出。旧记录可继续查看。音色版本 1–3 对应此前的合成与采样实现，版本 4 对应 Tone.js Instruments 采样。旧记录中缺省的旋律显示为「极简回旋」，缺省的单件乐器音量显示为 100%。

## 音频与数据

- `src/audio.js` 使用 Web Audio API 调度乐器录音采样、演奏选段和模拟音。网页在首次使用某个乐器时读取并缓存其采样，离线 HTML 已内嵌全部采样。合奏时按乐器数量分配增益，再分别应用每件乐器的音量。速度变化时保留旋律的播放位置，音符尾音随节拍收短。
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

《蓝色多瑙河》沿用原来的旋律条目；其他三个录音曲目也在「换一段旋律」中选择。各片段均由原录音截取为 32 秒，保留原演奏速度。处理包括音量匹配、淡入淡出和转码。编辑后的音频依各自对应的授权发布。

- 小约翰·施特劳斯《蓝色多瑙河》，European Archive 馆藏管弦乐录音。取自 00:00–00:32。[来源](https://commons.wikimedia.org/wiki/File:Strauss,_An_der_sch%C3%B6nen_blauen_Donau.ogg) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
- 巴赫《咏叹调》BWV 156，Carrie Rehkopf，小提琴与钢琴。取自 00:00.8–00:32.8。[来源](https://commons.wikimedia.org/wiki/File:Violinist_CARRIE_REHKOPF-BACH_ARIOSO.ogg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- 莫扎特《小提琴奏鸣曲》K. 304 第二乐章，Carrie Rehkopf，小提琴与钢琴。取自 00:14.7–00:46.7。[来源](https://commons.wikimedia.org/wiki/File:Violinist_CARRIE_REHKOPF-MOZART_SONATA_K304_2nd_mvt.ogg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- 巴赫 E 大调小提琴协奏曲 BWV 1042 慢板，Jacques Israelievitch 与 Advent Chamber Orchestra。取自 00:14–00:46，来自 Al Goldstein 收藏。[来源](https://commons.wikimedia.org/wiki/File:Bach_Emaj_Violin_Concerto_-_2._Adagio_sempre_Piano.ogg) · [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)

## 音色采样

钢琴、小提琴、长笛、单簧管、大提琴、竖琴、木吉他和木琴的 93 个音高样本均来自 [nbrosowsky/tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments/tree/622c2f1c32c8cfce4158ddc3eb26e518ddef37e5)，该项目以 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 发布其采样库。按该项目的[来源说明](https://github.com/nbrosowsky/tonejs-instruments/blob/622c2f1c32c8cfce4158ddc3eb26e518ddef37e5/sample-source-info.txt)，钢琴、小提琴、长笛、竖琴和木琴来自 Versilian Studios 的 VSCO 2 Community Edition，木吉他来自爱荷华大学 Musical Instrument Samples，大提琴来自 Freesound 上 flcellogrl 的 [Real Cello Notes](https://freesound.org/people/flcellogrl/packs/12408/)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）。

本站选取了部分音高，做了音量匹配、截取、单声道转码和播放时的音高调整。原来的马林巴由该库收录的木琴替代，旧记录仍显示原乐器名称。

## GitHub Pages

仓库的 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。推送到 `main` 会构建并发布 `dist/`，也可以在 **Actions** 手动运行 **Deploy Echo Lab to GitHub Pages**。站点地址可在该工作流的部署结果中查看。
