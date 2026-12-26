# GOLD engine v1: the ONLY API available
One call per file: GOLD.game(meta, g => { sprites and variables here; return { start(level){}, update(dt){}, draw(){} } });
The whole function runs again at every restart and level: keep ALL state in `let` variables inside it.
Screen g.W=90 x g.H=160 LEDs. x right, y DOWN, (x,y) is the CENTRE of things. Speeds in LED per second, times in seconds. dt is always 1/60.
The engine already does title, pause, game over, restart, HUD (points, lives, level, record), clearing, moving, drawing, removing. Never write those.
meta: { title, how: max 60 chars, controls: any of "drag" "tap" "swipe" "stick" "tilt" "lr" "a" "ab", lives: 1-9, time: seconds or 0, levels: 1-20, goal: points to pass a level or 0 }
Colours, one letter: w white s silver d darkgrey k black r red o orange y gold g green l lime c cyan b blue n navy p purple m pink f skin t brown . transparent

ENTITIES
g.sprite(name, rows, fps)  rows: ["..y..",".yyy."] equal length, 5-16 wide; an array of such arrays = animation
g.add({ sprite or shape:"box"|"ball"|"ring", w, h, color, x, y, vx, vy, ay, tag, z, edge, ttl, body, your own fields }) returns e
  edge: "die" (default: removed once outside) "stop" "bounce" "wrap" "none". ay gravity. ttl seconds to live. Change e.x, e.vx, e.sprite... freely
  body:true is blocked by solid map cells; e.ground is true when standing
g.remove(e)  g.all(tag) array  g.count(tag)  g.near(e,tag) closest or null
g.onHit(tagA,tagB,(a,b)=>{})  once per contact; declare it in start()
g.hit(e,tag) entity touching e now, or null  g.toward(e,target,speed) sets vx,vy

INPUT, read in update()
g.touch.x .y .dx .dy .down .pressed .released (one finger)   g.swipe "left"|"right"|"up"|"down"|""   g.stick.x .y and g.tilt.x .y from -1 to 1
g.btn.a .b .left .right held   g.btnp.a .b .left .right just pressed

LEVELS, CAMERA
g.map(rows, cell, { "#":"b", "o":(x,y)=>g.add({...}) })  from the top-left; a letter = solid block of that colour, a function = spawn there, "." empty
  returns a grid: set(c,r,letter) changes a cell
g.grid(cols,rows,cell,fill)  centred; has get(c,r) set(c,r,v) each((v,c,r)=>{}) x(c) y(r) at(x,y) gives {c,r}
g.world(w,h) bigger than the screen  g.follow(e)  g.cam(x,y) centre of the view

EXTRA DRAWING, lasts one frame
g.bg(()=>{}) drawn once and kept   g.px(x,y,c)   g.rect(x,y,w,h,c) from top-left   g.circle(x,y,r,c)   g.ring(x,y,r,c)
g.line(x1,y1,x2,y2,c)   g.text(str,x,y,c,size) centred, size 0 tiny 1 2 3   g.light(x,y,r) farther than r goes dark

EFFECTS
g.burst(x,y,c,n)  g.pop(str,x,y,c)  g.shake(1-5)  g.flash(c)
g.tween(obj,{x:10},sec,"linear"|"in"|"out"|"inout"|"back"|"bounce",then)
g.after(sec,fn)  g.every(sec,fn)  both return a cancel function

SOUND
g.sfx("coin"|"jump"|"shoot"|"hit"|"boom"|"power"|"click"|"step"|"win"|"lose")
g.tone(hz,sec,"square"|"triangle"|"saw"|"noise",hzEnd)  g.music("c4 e4 g4 - c5 -",{bpm,wave}) loops, null stops  g.buzz(5-60 ms)

PLAY
g.score(n)  g.points  g.best  g.loseLife() with 1 s immunity  g.lives (g.lives++ gives one)  g.lose()  g.win()  g.nextLevel()  g.level  g.time
g.diff grows by itself from 0 to 1: use it for speed, number and aim of dangers   g.save(key,value)  g.load(key,default)
g.rnd(a,b)  g.rndi(a,b) inclusive  g.pick(array)  g.chance(p)  g.clamp(v,a,b)  g.lerp(a,b,t)  g.dist(a,b)

MUST
Points possible within 10 s. Standing still must lose within 60 s, or set meta.time. First 3 s safe. Max 200 entities. Every loop has a fixed bound.
Only the names above exist: no Math.random, Date, setTimeout, window, document, fetch. Text shown to the player is Italian, UPPERCASE.
