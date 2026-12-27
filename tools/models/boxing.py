"""Boxing: four invented boxers and the hall. python3 tools/models/boxing.py [name] [--prev]"""
from blades_lib import *
PREV = '--prev' in sys.argv; ONLY = [a for a in sys.argv[1:] if not a.startswith('-')]
def boxer(name, skin, trunks, trim, glove, shoes, muscle=1., belly=0., bust=0., body=None, fc=None, deco=None):
    c = Char(**(body or {})); J, m, T, d = c.J, muscle, c.T, c.d; sx = J['armL'][0]; sz = J['armL'][2]; ch = J['chest']; hp = J['hips']; hw = J['legL'][0]
    B = [ell((0, .0, hp[2] + .01), (hw * 1.75, .115 + belly * .03, .12), bone='hips'), ell((0, .004 - belly * .05, J['spine'][2] + .02), (.118 * (.8 + .2 * m) + belly * .06, .092 + belly * .075, .14 * T), bone='spine', k=.05),
         ell((0, .015, ch[2] + .07 * T), (sx * .84, .105, .15 * T), bone='chest', k=.05), *sym(ell((sx * .43, -.062 - bust * .025, ch[2] + .10 * T), (sx * .47, .034 + .012 * m + bust * .03, .052 + .012 * bust), rot=(0, 18, 0), bone='chest', k=.045 - .02 * bust)),
         *sym(cap((.025, .02, J['neck'][2] + .02), (sx * .86, .015, sz + .02), .036 * m, .04 * m, bone='chest', k=.05)), cap(J['neck'] - A(0, 0, .05), J['head'] + A(0, .0, .05), .056 * (.7 + .3 * m), .052 * (.7 + .3 * m), bone='neck', k=.04),
         *sym(ell(J['armL'] + A(.004, 0, .004), A(.062, .062, .066) * (.55 + .45 * m), bone='armL', k=.03), cap(J['armL'], J['foreL'], .053 * m, .043 * m, bone='armL', k=.03), ell(J['armL'] + d * .14 + A(0, -.014, .006), A(.046, .05, .075) * m, rot=(0, -38, 0), bone='armL', k=.03), cap(J['foreL'], J['handL'], .046 * m, .034, bone='foreL', k=.025), ell(J['foreL'] + d * .06, A(.05, .05, .07) * m, rot=(0, -38, 0), bone='foreL', k=.03)),
         *sym(cap(J['legL'] - A(0, 0, .02), J['shinL'], (.098 + belly * .008) * (.6 + .4 * m), .066, bone='legL', k=.03), cap(J['shinL'], J['footL'], .06, .046, bone='shinL', k=.025), ell(J['shinL'] + A(.004, .025, -.11), (.056, .062, .1), bone='shinL', k=.03), ell(J['shinL'] + A(0, -.03, .0), (.03, .022, .034), bone='shinL', k=.02))]
    if not belly and not bust:
        for i, z in enumerate((.05, -.01, -.07)): B += sym(ell((.034, -.09, J['spine'][2] + z * T + .03), (.031, .018, .026 * T), bone='spine', k=.012))
    base = rgb(skin)
    c.blob('body', B, lambda P: np.tile(base, (len(P), 1)), 'skin', h=.012, tris=3400, soft=.04)
    q = c.face(skin, **(fc or {}))
    # trunks with a waistband and side stripe
    wz = hp[2] + .075; S = [ell((0, -.004 - belly * .03, hp[2] + .0), (hw * 1.95 + belly * .03, .14 + belly * .05, .115), bone='hips'), *sym(cap(J['legL'] + A(.006, 0, .01), J['legL'] + A(.03, 0, -.2), .105, .125, bone='legL', k=.03)), rbox((0, 0, wz + .2), (.5, .5, .14), .01, k=.006, op='-', bone='hips'), *sym(rbox((.14, 0, J['legL'][2] - .33), (.2, .4, .14), .01, k=.008, op='-', bone='legL'))]
    tc, tt = rgb(trunks), rgb(trim)
    def tcol(P): s = (np.abs(P[:, 1]) < .03) & (np.abs(P[:, 0]) > hw * 1.2); b = P[:, 2] < J['legL'][2] - .17; w = P[:, 2] > wz - .03; o = np.tile(tc, (len(P), 1)); o[s | b | w] = tt; return o
    c.blob('trunks', S, tcol, 'gloss', h=.019, tris=0, soft=.05)
    # boots
    F = J['footL']; c.blob('boots', sym(cap(F + A(0, .0, .1), F + A(0, .0, -.01), .062, .056, bone='shinL', k=.02), ell(F + A(.004, -.055, -.045), (.056, .118, .048), bone='footL', k=.03), ell(F + A(.004, -.052, -.07), (.058, .125, .022), bone='footL', k=.01)), lambda P: np.where((P[:, 2] < .02)[:, None] | (np.abs(P[:, 2] - .16) < .012)[:, None], rgb('#f4f0e8'), rgb(shoes)), 'matte', h=.011, tris=1700, soft=.02)
    # gloves: knuckles away from the wrist, palm facing in; laces cuff
    w = J['handL']; n = A(-d[2], 0, d[0]); p = lambda a, b, y: w + d * a + n * b + A(0, y, 0); R = (0, 90 - 52 + 90, 0)
    G = [ell(p(.112, .004, -.0), (.096, .1, .118), rot=(0, -38, 0), bone='handL', k=.03), ell(p(.165, .012, -.0), (.086, .102, .07), rot=(0, -38, 0), bone='handL', k=.03), cap(p(.05, -.045, -.085), p(.14, -.062, -.078), .036, .036, bone='handL', k=.012), cap(p(-.075, 0, 0), p(.03, 0, 0), .064, .06, bone='handL', k=.012)]
    gc, wh = rgb(glove), rgb('#f6f2ea'); W0 = lambda P: ((P * A(1, 1, 1) - w * np.sign(P[:, :1]) * A(1, 0, 0) - w * A(0, 1, 1)) * np.stack([np.sign(P[:, 0]), np.ones(len(P)), np.ones(len(P))], 1)) @ d
    c.blob('gloves', sym(*G), lambda P: np.where(((W0(P) < .0) & (W0(P) > -.055))[:, None], wh, gc), 'gloss', h=.0095, tris=2200, soft=.02)
    if deco: deco(c, q)
    H = c.H
    if PREV: c.finish(None, f'/home/claude/qa/work/blades/{name}_h.png', eye=(H[0] + .3, H[1] - .9, H[2] + .05), look=H, size=(420, 420)); preview(f'/home/claude/qa/work/blades/{name}.png', eye=(.9, -3.2, 1.5), look=(0, 0, .98), size=(420, 640), samples=12); return
    c.finish(None if PREV else f'boxing/{name}.glb', f'/home/claude/qa/work/blades/{name}.png' if PREV else None)
def hair(c, S, col, tris=1800, h=.008, cls='matte'): c.blob('hair', S, col, cls, h=h, tris=tris, soft=.015)
def biscuit(c, q):     # a round, friendly baker: cap, moustache, dimples
    k = c.k; c.blob('cap', [ell(q(0, .02, .125), A(.115, .118, .06) * k, bone='head'), ell(q(.03, .02, .155), A(.085, .085, .04) * k, bone='head', k=.03), cap(q(-.07, -.03, .095), q(.07, -.03, .095), .046 * k, bone='head', k=.03)], '#fbf6ec', 'matte', h=.01, tris=1100)
    c.rigid(torus('band', .107 * k, .012 * k, at=q(0, .012, .083), rot=(-4, 0, 0), seg=28, seg2=8), 'head', '#e8483a', 'gloss')
    hair(c, [*sym(cap(q(.006, -.118, -.036), q(.04, -.108, -.04), .013 * k, .010 * k, bone='head', k=.012), cap(q(.04, -.108, -.04), q(.066, -.09, -.026), .010 * k, .004 * k, bone='head', k=.012))], '#8a5a2a', 700, .006)
def lou(c, q):         # skinny speedster with a huge quiff and a lightning bolt
    hair(c, [ell(q(0, .03, .07), A(.1, .1, .07), bone='head'), cap(q(0, -.02, .12), q(0, -.1, .165), .05, .042, bone='head', k=.04), cap(q(0, -.1, .165), q(.0, -.07, .215), .042, .018, bone='head', k=.03), *sym(cap(q(.05, -.02, .11), q(.03, -.09, .15), .035, .025, bone='head', k=.03), cap(q(.094, .0, .05), q(.096, -.012, -.02), .012, .006, bone='head', k=.02))], '#f2c21a', 1800)
    hp = c.J['hips']; c.rigid(extrude('bolt', [(0, .05), (-.028, -.004), (-.006, -.004), (-.014, -.05), (.026, .012), (.006, .012), (.018, .05)], .012, at=(.0, -.155, hp[2] + .04), rot=(80, 0, 0), bevel=.003), 'hips', '#ffd84a', 'metal')
def greta(c, q):       # stone-steady strongwoman: braids, headband, freckles
    hair(c, [ell(q(0, .018, .05), A(.112, .122, .095), bone='head'), ell(q(0, .1, .01), A(.07, .05, .07), bone='head', k=.04), *sym(ell(q(.09, .03, .09), A(.045, .045, .045), bone='head', k=.02)), ell(q(0, -.115, -.012), A(.078, .05, .062), bone='head', k=.02, op='-')], '#a8401c', 2200)
    for s in (-1, 1):
        for i in range(5): c.rigid(ball('br', .024 - i * .002, at=q(s * (.105 + i * .004), .045 - i * .004, -.02 - i * .036), scale=(1, 1, .85), seg=10), 'head', '#a8401c')
        c.rigid(torus('tie', .012, .006, at=q(s * .122, .026, -.185), seg=12, seg2=6), 'head', '#ffd84a', 'metal')
    c.rigid(torus('hb', .1005, .012, at=q(0, .006, .062), rot=(-8, 0, 0), seg=30, seg2=8), 'head', '#2a9a8a', 'gloss')
    H = c.J['chest']; c.blob('top', [ell((0, .012, H[2] + .075 * c.T), (.186, .124, .092), bone='chest'), *sym(ell((.088, -.088, H[2] + .098 * c.T), (.104, .082, .092), bone='chest', k=.02))], '#2a9a8a', 'gloss', h=.012, tris=1300)
def duke(c, q):        # the champion: silver beard, monocle-free swagger, gold belt, star on the brow
    hair(c, [ell(q(0, .035, .06), A(.107, .108, .078), bone='head'), cap(q(-.06, -.03, .115), q(.07, -.04, .125), .03, .036, bone='head', k=.04), cap(q(.02, -.06, .13), q(.09, -.05, .10), .026, .014, bone='head', k=.03)], '#22222c', 1600)
    hair(c, [*sym(cap(q(.09, -.02, -.02), q(.062, -.07, -.075), .016, .024, bone='jaw', k=.03), cap(q(.004, -.122, -.036), q(.045, -.105, -.046), .012, .007, bone='head', k=.008)), cap(q(-.04, -.085, -.095), q(.04, -.085, -.095), .025, bone='jaw', k=.03), cap(q(0, -.095, -.1), q(0, -.11, -.16), .028, .008, bone='jaw', k=.03)], '#e4e6ee', 1700)
    hp = c.J['hips']; c.rigid(torus('belt', 1., .03, at=(0, -.002, hp[2] + .055), seg=36, seg2=8), 'hips', '#f0b82a', 'metal') if False else None
    c.rigid(lathe('bk', [(0, 0), (.075, 0), (.08, .008), (.066, .018), (.05, .012), (.046, .022), (0, .026)], at=(0, -.142, hp[2] + .055), rot=(96, 0, 0), seg=26), 'hips', '#f4bc30', 'metal'); c.rigid(extrude('star', [(math.sin(i * math.pi / 5) * (.034 if i % 2 == 0 else .015), math.cos(i * math.pi / 5) * (.034 if i % 2 == 0 else .015)) for i in range(10)], .01, at=(0, -.162, hp[2] + .055), rot=(90, 0, 0), bevel=.002), 'hips', '#c82a3a', 'gloss')
R = {'biscuit': lambda: boxer('biscuit', '#f0b48c', '#f6e4c0', '#c8743a', '#e8963a', '#7a4a2a', muscle=1.05, belly=1., body=dict(h=1.72, sw=.205, hw=.105, head=1.2), fc=dict(r=.15, wide=1.12, jaw=1.1, cheek=1., nose=(.027, .026, .023), eye=.027, brow='#8a5a2a', browt=.0085, blush=.8, mouth=.03), deco=biscuit),
     'lou': lambda: boxer('lou', '#c98a5c', '#2a5af0', '#ffd84a', '#2a5af0', '#ffd84a', muscle=.86, body=dict(h=1.86, sw=.19, hw=.088, arm=(.31, .30), leg=(.46, .45), head=1.05), fc=dict(r=.13, wide=.94, jaw=.78, chin=.35, cheek=.1, nose=(.014, .034, .015), eye=.032, brow='#c8921a', iris='#2a8a4a'), deco=lou),
     'greta': lambda: boxer('greta', '#f2c2a0', '#1f6a62', '#f2ece0', '#2a9a8a', '#1f6a62', muscle=1.12, bust=1., body=dict(h=1.84, sw=.212, hw=.108, head=1.08), fc=dict(r=.134, wide=1.0, jaw=.9, cheek=.5, nose=(.014, .02, .013), eye=.032, brow='#8a3416', browt=.008, iris='#2a8a7a', lash=True, lip='#b84a4a', blush=.6), deco=greta),
     'duke': lambda: boxer('duke', '#7a4a30', '#5a1a8a', '#f0b82a', '#c82a3a', '#f0b82a', muscle=1.3, body=dict(h=1.94, sw=.24, hw=.112, arm=(.31, .29), leg=(.46, .45), head=1.12), fc=dict(r=.14, wide=1.03, jaw=1.12, chin=.5, cheek=.2, nose=(.024, .026, .018), eye=.026, brow='#e4e6ee', browt=.0115, iris='#8a5a1a', blush=.2), deco=duke)}
if __name__ == '__main__':
    for n, f in R.items():
        if not ONLY or n in ONLY: f()
