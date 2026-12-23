// Light calculator for the flat: gathers the light of the sky and of the lamps with their bounces into the light atlas. Rooms and windows come with the geometry (dump.mjs).
// Direct sunlight is not here: the page works it out itself for the hour on its clock, so these maps serve any time of day.
// Channels: 0 sky, 2 lamps of the rooms without windows, 3 all other lamps (1 is spare). Outputs: dusk (0), lamp (2+3).
// gcc -O3 -march=native -ffast-math -fopenmp bake.c -lm -o bake ; ./bake full.bin open out_prefix [rays]
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <stdint.h>
typedef struct { float x, y, z; } v3;
static inline v3 V(float x, float y, float z) { v3 r = { x, y, z }; return r; }
static inline v3 add(v3 a, v3 b) { return V(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline v3 sub(v3 a, v3 b) { return V(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline v3 mul(v3 a, float k) { return V(a.x * k, a.y * k, a.z * k); }
static inline float dot(v3 a, v3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline v3 cross(v3 a, v3 b) { return V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline v3 norm(v3 a) { return mul(a, 1.f / sqrtf(dot(a, a) + 1e-20f)); }
typedef struct { v3 p, n; float u, v; } Vert;
typedef struct { v3 a, e1, e2; int id; } Tri;
typedef struct { float lo[3]; int left; float hi[3]; int n; } Node; // n>0: leaf
typedef struct { Node *nodes; Tri *t; int nn; } BVH;
typedef struct { int i[3], ch, f; float al[3]; } Face;
typedef struct { int x, y, w, h; float two; } Chart;
static Vert *vt; static Face *fc; static Chart *ch; static int W, H, NV, NT, NC, NL; static float *lights;

static v3 *cen, *blo, *bhi; static int *ord;
static int build(BVH *b, int s, int e) {
  int id = b->nn++; Node *nd = &b->nodes[id]; float lo[3] = { 1e9, 1e9, 1e9 }, hi[3] = { -1e9, -1e9, -1e9 }, cl[3] = { 1e9, 1e9, 1e9 }, chh[3] = { -1e9, -1e9, -1e9 };
  for (int i = s; i < e; i++) for (int k = 0; k < 3; k++) { float a = (&blo[ord[i]].x)[k], c = (&bhi[ord[i]].x)[k], m = (&cen[ord[i]].x)[k]; if (a < lo[k]) lo[k] = a; if (c > hi[k]) hi[k] = c; if (m < cl[k]) cl[k] = m; if (m > chh[k]) chh[k] = m; }
  memcpy(nd->lo, lo, 12); memcpy(nd->hi, hi, 12); int n = e - s; nd->n = n; nd->left = s; if (n <= 3) return id;
  float best = 1e30; int ba = -1, bb = 0; const int B = 16;
  for (int k = 0; k < 3; k++) { float ext = chh[k] - cl[k]; if (ext < 1e-6f) continue; int cnt[16] = { 0 }; float bl[16][3], bh[16][3]; for (int q = 0; q < B; q++) for (int j = 0; j < 3; j++) { bl[q][j] = 1e9; bh[q][j] = -1e9; }
    for (int i = s; i < e; i++) { int q = (int)(((&cen[ord[i]].x)[k] - cl[k]) / ext * B); if (q > B - 1) q = B - 1; cnt[q]++; for (int j = 0; j < 3; j++) { float a = (&blo[ord[i]].x)[j], c = (&bhi[ord[i]].x)[j]; if (a < bl[q][j]) bl[q][j] = a; if (c > bh[q][j]) bh[q][j] = c; } }
    float ra[16]; float l2[3] = { 1e9, 1e9, 1e9 }, h2[3] = { -1e9, -1e9, -1e9 }; int c2 = 0;
    for (int q = B - 1; q > 0; q--) { for (int j = 0; j < 3; j++) { if (bl[q][j] < l2[j]) l2[j] = bl[q][j]; if (bh[q][j] > h2[j]) h2[j] = bh[q][j]; } c2 += cnt[q]; float dx = h2[0] - l2[0], dy = h2[1] - l2[1], dz = h2[2] - l2[2]; ra[q] = c2 ? (dx * dy + dy * dz + dz * dx) * c2 : 0; }
    float l1[3] = { 1e9, 1e9, 1e9 }, h1[3] = { -1e9, -1e9, -1e9 }; int c1 = 0;
    for (int q = 0; q < B - 1; q++) { for (int j = 0; j < 3; j++) { if (bl[q][j] < l1[j]) l1[j] = bl[q][j]; if (bh[q][j] > h1[j]) h1[j] = bh[q][j]; } c1 += cnt[q]; if (!c1 || c1 == n) continue; float dx = h1[0] - l1[0], dy = h1[1] - l1[1], dz = h1[2] - l1[2]; float c = (dx * dy + dy * dz + dz * dx) * c1 + ra[q + 1]; if (c < best) { best = c; ba = k; bb = q; } } }
  if (ba < 0) return id;
  float ext = chh[ba] - cl[ba]; int i = s, j = e - 1; while (i <= j) { int q = (int)(((&cen[ord[i]].x)[ba] - cl[ba]) / ext * B); if (q > B - 1) q = B - 1; if (q <= bb) i++; else { int t = ord[i]; ord[i] = ord[j]; ord[j] = t; j--; } }
  if (i == s || i == e) return id;
  nd->n = 0; build(b, s, i); int r = build(b, i, e); b->nodes[id].left = r; return id; // left child is id+1
}
static BVH make(int (*pick)(int)) {
  int *ids = malloc(sizeof(int) * NT), n = 0; for (int i = 0; i < NT; i++) if (pick(i)) ids[n++] = i;
  BVH b = { malloc(sizeof(Node) * (2 * n + 2)), malloc(sizeof(Tri) * (n + 1)), 0 }; if (!n) return b; cen = malloc(12 * n); blo = malloc(12 * n); bhi = malloc(12 * n); ord = malloc(4 * n);
  for (int i = 0; i < n; i++) { v3 a = vt[fc[ids[i]].i[0]].p, c = vt[fc[ids[i]].i[1]].p, d = vt[fc[ids[i]].i[2]].p; ord[i] = i; for (int k = 0; k < 3; k++) { float p = (&a.x)[k], q = (&c.x)[k], r = (&d.x)[k]; (&blo[i].x)[k] = fminf(p, fminf(q, r)); (&bhi[i].x)[k] = fmaxf(p, fmaxf(q, r)); (&cen[i].x)[k] = ((&blo[i].x)[k] + (&bhi[i].x)[k]) * .5f; } }
  build(&b, 0, n); for (int i = 0; i < n; i++) { int f = ids[ord[i]]; v3 a = vt[fc[f].i[0]].p; b.t[i].a = a; b.t[i].e1 = sub(vt[fc[f].i[1]].p, a); b.t[i].e2 = sub(vt[fc[f].i[2]].p, a); b.t[i].id = f; }
  free(cen); free(blo); free(bhi); free(ord); free(ids); return b;
}
static inline float slab(const Node *n, v3 o, v3 iv, float tm) { float a = (n->lo[0] - o.x) * iv.x, b = (n->hi[0] - o.x) * iv.x, c = (n->lo[1] - o.y) * iv.y, d = (n->hi[1] - o.y) * iv.y, e = (n->lo[2] - o.z) * iv.z, f = (n->hi[2] - o.z) * iv.z; float t0 = fmaxf(fmaxf(fminf(a, b), fminf(c, d)), fmaxf(fminf(e, f), 0)), t1 = fminf(fminf(fmaxf(a, b), fmaxf(c, d)), fminf(fmaxf(e, f), tm)); return t0 <= t1 ? t0 : 1e30f; }
static inline int hitTri(const Tri *t, v3 o, v3 d, float *tm, float *bu, float *bv) { v3 p = cross(d, t->e2); float det = dot(t->e1, p); if (fabsf(det) < 1e-12f) return 0; float i = 1.f / det; v3 s = sub(o, t->a); float u = dot(s, p) * i; if (u < 0 || u > 1) return 0; v3 q = cross(s, t->e1); float v = dot(d, q) * i; if (v < 0 || u + v > 1) return 0; float k = dot(t->e2, q) * i; if (k <= 1e-4f || k >= *tm) return 0; *tm = k; *bu = u; *bv = v; return 1; }
static inline v3 inv(v3 d) { return V(1.f / (fabsf(d.x) < 1e-9f ? 1e-9f : d.x), 1.f / (fabsf(d.y) < 1e-9f ? 1e-9f : d.y), 1.f / (fabsf(d.z) < 1e-9f ? 1e-9f : d.z)); }
static int closest(const BVH *b, v3 o, v3 d, float *tm, float *bu, float *bv) {
  int st[64], sp = 0, best = -1, cur = 0; v3 iv = inv(d); if (!b->nn || slab(&b->nodes[0], o, iv, *tm) > 1e29f) return -1;
  for (;;) { const Node *n = &b->nodes[cur]; if (n->n) { for (int i = 0; i < n->n; i++) if (hitTri(&b->t[n->left + i], o, d, tm, bu, bv)) best = b->t[n->left + i].id; if (!sp) break; cur = st[--sp]; continue; }
    int l = cur + 1, r = n->left; float a = slab(&b->nodes[l], o, iv, *tm), c = slab(&b->nodes[r], o, iv, *tm); if (a > c) { int t = l; l = r; r = t; float q = a; a = c; c = q; } if (a > 1e29f) { if (!sp) break; cur = st[--sp]; continue; } if (c < 1e29f) st[sp++] = r; cur = l; }
  return best;
}
static int count(const BVH *b, v3 o, v3 d, float tm, int max) { // number of hits up to max
  int st[64], sp = 0, c = 0, cur = 0; v3 iv = inv(d); if (!b->nn || slab(&b->nodes[0], o, iv, tm) > 1e29f) return 0;
  for (;;) { const Node *n = &b->nodes[cur]; if (n->n) { for (int i = 0; i < n->n; i++) { float t = tm, u, v; if (hitTri(&b->t[n->left + i], o, d, &t, &u, &v) && ++c >= max) return c; } if (!sp) break; cur = st[--sp]; continue; }
    int l = cur + 1, r = n->left; float a = slab(&b->nodes[l], o, iv, tm), e = slab(&b->nodes[r], o, iv, tm); if (a > 1e29f && e > 1e29f) { if (!sp) break; cur = st[--sp]; continue; } if (a > 1e29f) cur = r; else { if (e < 1e29f) st[sp++] = r; cur = l; } }
  return c;
}
static BVH solidB, sheerB;
static inline float through(v3 o, v3 d, float tm) { if (count(&solidB, o, d, tm, 1)) return 0; int c = count(&sheerB, o, d, tm, 2); return c == 0 ? 1.f : c == 1 ? .62f : .45f; }
static int skipLayer = 8;
static int pickSolid(int i) { return (fc[i].f & 3) == 0 && !(fc[i].f & skipLayer); }
static int pickSheer(int i) { return (fc[i].f & 3) == 1 && !(fc[i].f & skipLayer); }

typedef struct { v3 p, n, g, dx, dy; float al[3], two; int ext; } Texel;
static uint32_t rs(uint32_t *s) { uint32_t x = *s; x ^= x << 13; x ^= x >> 17; x ^= x << 5; return *s = x; }
static inline float rf(uint32_t *s) { return (rs(s) >> 8) * (1.f / 16777216.f); }
static inline float mix_(float a, float b, float k) { return a + (b - a) * k; }
static inline float fr(float x) { return x - floorf(x); }
static void basis(v3 n, v3 *t, v3 *b) { v3 a = fabsf(n.y) < .9f ? V(0, 1, 0) : V(1, 0, 0); *t = norm(cross(a, n)); *b = cross(n, *t); }
static int cut;
static v3 sky(v3 d) {
  if (cut) { float k = d.y > 0 ? .42f + .58f * d.y : .10f; return V(1.f * k, .985f * k, .96f * k); } // soft studio dome over the open model
  if (d.y < 0) return V(.31f, .31f, .275f); float k = sqrtf(d.y); return V(1.05f - .5f * k, 1.08f - .36f * k, 1.12f - .12f * k);
}
typedef struct { float dir, pl, in, a, z, z0, z1; } Win; static Win *win; static int NW; // side it looks to (0 n, 1 e, 2 s, 3 w), plane of the glass, plane of the inner wall face, from, to along the wall, heights
typedef struct { float x0, z0, x1, z1; } Rect; static Rect *rc; static int NR; static float FULLH;
static inline int inRooms(v3 p, float g) { for (int i = 0; i < NR; i++) if (p.x > rc[i].x0 - g && p.x < rc[i].x1 + g && p.z > rc[i].z0 - g && p.z < rc[i].z1 + g) return 1; return 0; }
static inline float depthIn(const Win *w, v3 p, float plane) { int d = (int)w->dir; return d == 0 ? p.z - plane : d == 2 ? plane - p.z : d == 3 ? p.x - plane : plane - p.x; } // metres from that plane into the room

int main(int ac, char **av) {
  FILE *f = fopen(av[1], "rb"); int hd[8]; if (!f || fread(hd, 4, 8, f) != 8) return 1; W = hd[0]; H = hd[1]; NV = hd[2]; NT = hd[3]; NC = hd[4]; NL = hd[5]; NR = hd[6]; NW = hd[7];
  cut = strstr(av[1], "cut") != 0; skipLayer = strcmp(av[2], "closed") == 0 ? 4 : 8; int N = ac > 4 ? atoi(av[4]) : 192;
  long all = NV * 8L + NT * 8L + NC * 5L + NL * 8L + NR * 4L + NW * 7L + 1; float *b = malloc(4L * all); if (fread(b, 4, all, f) != (size_t)all) return 1; fclose(f);
  vt = malloc(sizeof(Vert) * NV); for (int i = 0; i < NV; i++) memcpy(&vt[i], b + i * 8L, 32); float *q = b + NV * 8L;
  fc = malloc(sizeof(Face) * NT); for (int i = 0; i < NT; i++, q += 8) { for (int k = 0; k < 3; k++) fc[i].i[k] = (int)q[k]; fc[i].ch = (int)q[3]; fc[i].f = (int)q[4]; memcpy(fc[i].al, q + 5, 12); }
  ch = malloc(sizeof(Chart) * NC); for (int i = 0; i < NC; i++, q += 5) { ch[i].x = (int)q[0]; ch[i].y = (int)q[1]; ch[i].w = (int)q[2]; ch[i].h = (int)q[3]; ch[i].two = q[4]; } lights = q; rc = (Rect *)(q + NL * 8L); win = (Win *)(q + NL * 8L + NR * 4L); float *ms = q + NL * 8L + NR * 4L + NW * 7L; FULLH = ms[0];
  solidB = make(pickSolid); sheerB = make(pickSheer);
  long P = (long)W * H; int *map = malloc(4 * P); for (long i = 0; i < P; i++) map[i] = -1; int cap = 1 << 20, n = 0; Texel *tx = malloc(sizeof(Texel) * cap); int *where = malloc(4L * P);
  for (int i = 0; i < NT; i++) { Chart *c = &ch[fc[i].ch]; if (c->w == 0) continue; Vert *A = &vt[fc[i].i[0]], *B = &vt[fc[i].i[1]], *C = &vt[fc[i].i[2]]; v3 g = cross(sub(B->p, A->p), sub(C->p, A->p)); if (dot(g, g) < 1e-18f) continue; g = norm(g);
    float ax = A->u * (c->w - 1), ay = A->v * (c->h - 1), bx = B->u * (c->w - 1), by = B->v * (c->h - 1), cx = C->u * (c->w - 1), cy = C->v * (c->h - 1), det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (fabsf(det) < 1e-9f) continue;
    int x0 = (int)floorf(fminf(ax, fminf(bx, cx)) - .01f), x1 = (int)ceilf(fmaxf(ax, fmaxf(bx, cx)) + .01f), y0 = (int)floorf(fminf(ay, fminf(by, cy)) - .01f), y1 = (int)ceilf(fmaxf(ay, fmaxf(by, cy)) + .01f);
    for (int y = y0 < 0 ? 0 : y0; y <= y1 && y < c->h; y++) for (int x = x0 < 0 ? 0 : x0; x <= x1 && x < c->w; x++) {
      float u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / det, v = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / det; if (u < -2e-3f || v < -2e-3f || u + v > 1.002f) continue; long k = (long)(c->y + y) * W + c->x + x; if (map[k] >= 0) continue;
      float in = .32f, sx = x + (x == 0 ? in : x == c->w - 1 ? -in : 0), sy = y + (y == 0 ? in : y == c->h - 1 ? -in : 0); u = ((sx - ax) * (cy - ay) - (cx - ax) * (sy - ay)) / det; v = ((bx - ax) * (sy - ay) - (sx - ax) * (by - ay)) / det;
      if (n == cap) { cap *= 2; tx = realloc(tx, sizeof(Texel) * cap); } Texel *t = &tx[n]; v3 e1 = sub(B->p, A->p), e2 = sub(C->p, A->p);
      t->p = add(A->p, add(mul(e1, u), mul(e2, v))); t->n = norm(add(mul(A->n, 1 - u - v), add(mul(B->n, u), mul(C->n, v)))); t->g = dot(g, t->n) < 0 ? mul(g, -1) : g;
      t->dx = add(mul(e1, (cy - ay) / det), mul(e2, -(by - ay) / det)); t->dy = add(mul(e1, -(cx - ax) / det), mul(e2, (bx - ax) / det)); if (x == 0 || x == c->w - 1) t->dx = mul(t->dx, .5f); if (y == 0 || y == c->h - 1) t->dy = mul(t->dy, .5f);
      memcpy(t->al, fc[i].al, 12); t->two = c->two; v3 p = t->p; t->ext = cut || !inRooms(p, .18f) || p.y > FULLH + .003f || p.y < -.01f; for (int k = 0; k < NW && !t->ext; k++) { float a = ((int)win[k].dir & 1) ? p.z : p.x; if (depthIn(&win[k], p, win[k].in) < .42f && depthIn(&win[k], p, win[k].in) > -.6f && a > win[k].a - .3f && a < win[k].z + .3f) t->ext = 1; } where[n] = k; map[k] = n++; } }
  fprintf(stderr, "%s %s: %dx%d, texels %d, rays %d\n", av[1], av[2], W, H, n, N);
  uint32_t *hit = malloc(4L * n * N); float *D = calloc(n * 12L, 4), *S = calloc(n * 3L, 4), *bad = calloc(n, 4); // D: direct light, S: gathered sky
  if (!hit) { fprintf(stderr, "no memory\n"); return 1; } const float G1 = .7548776662f, G2 = .5698402910f;
#pragma omp parallel for schedule(dynamic, 512)
  for (int i = 0; i < n; i++) { Texel *t = &tx[i]; uint32_t s = i * 2654435761u + 12345u; if (!s) s = 1; for (int k = 0; k < 6; k++) rs(&s); float r1 = rf(&s), r2 = rf(&s), r3 = rf(&s), r4 = rf(&s);
    int sides = t->two > 0 ? 2 : 1; float day[3] = { 0 }, sn[3] = { 0 }, lamp[6] = { 0 };
    for (int sd = 0; sd < sides; sd++) { float w = sides == 1 ? 1 : sd ? t->two : 1 - t->two; v3 nn = sd ? mul(t->n, -1) : t->n, gg = sd ? mul(t->g, -1) : t->g;
      if (!t->ext) for (int wi = 0; wi < NW; wi++) { const Win *wn = &win[wi]; const int ew = (int)wn->dir & 1; const float z0 = wn->z0 + .06f, z1 = wn->z1 - .06f, pl = wn->pl; float A = (wn->z - wn->a) * (z1 - z0), ds = depthIn(wn, t->p, pl); if (ds <= .02f) continue; const int K = 40; float acc[3] = { 0 }; int seen = 0;
        for (int k = 0; k < K; k++) { if (k == 12 && !seen) break; float u = mix_(wn->a, wn->z, fr(r1 + k * G1)), v = mix_(z0, z1, fr(r2 + k * G2)); v3 o = add(add(t->p, mul(gg, 1.5e-3f)), add(mul(t->dx, fr(r3 + k * G2) - .5f), mul(t->dy, fr(r4 + k * G1) - .5f))); v3 e = sub(ew ? V(pl, v, u) : V(u, v, pl), o); float d2 = dot(e, e), d1 = sqrtf(d2); v3 d = mul(e, 1 / d1); float cs = dot(nn, d); if (cs <= 0 || dot(gg, d) <= 0) continue; float T = through(o, d, 1e9f); if (T <= 0) continue; seen = 1; float cw = fabsf(ew ? d.x : d.z), g = cs * cw / fmaxf(d2, .02f) * T * .88f; v3 L = sky(d); acc[0] += L.x * g; acc[1] += L.y * g; acc[2] += L.z * g; }
        float k = A / K / M_PI * w; for (int j = 0; j < 3; j++) day[j] += acc[j] * k; }
      for (int l = 0; l < NL; l++) { float *L = lights + l * 8; v3 c = V(L[0], L[2], L[1]); v3 e0 = sub(c, t->p); float d0 = dot(e0, e0); if (d0 > 64) continue; int K = d0 < 4 ? 14 : 8; float a = 0; for (int k = 0; k < K; k++) { float u = fr(r1 + k * G1) * 2 - 1, v = fr(r2 + k * G2) * 6.2831853f, q = sqrtf(1 - u * u), R = L[3]; v3 pt = add(c, V(cosf(v) * q * R, u * R, sinf(v) * q * R)); v3 o = add(add(t->p, mul(gg, 1.5e-3f)), add(mul(t->dx, fr(r3 + k * G2) - .5f), mul(t->dy, fr(r4 + k * G1) - .5f))); v3 e = sub(pt, o); float d2 = dot(e, e), d1 = sqrtf(d2); v3 d = mul(e, 1 / d1); float cs = dot(nn, d); if (cs <= 0 || dot(gg, d) <= 0) continue;
          float I; int kind = (int)L[7] % 10; if (kind == 1) { I = d.y > 0 ? 1.5f * powf(d.y, 1.3f) : 0; } else if (kind == 0) I = .30f + .75f * fabsf(d.y); else I = .7f; if (I <= 0) continue; if (count(&solidB, o, d, d1 - 1e-3f, 1)) continue; a += I * cs / fmaxf(d2, .006f); }
        a *= w / K / M_PI; float *z = lamp + (L[7] >= 10 ? 0 : 3); for (int j = 0; j < 3; j++) z[j] += a * L[4 + j]; } }
    for (int j = 0; j < 3; j++) { D[i * 12L + j] = day[j]; D[i * 12L + 3 + j] = sn[j]; D[i * 12L + 6 + j] = lamp[j]; D[i * 12L + 9 + j] = lamp[3 + j]; }
    int back = 0; float sk[3] = { 0 }; for (int k = 0; k < N; k++) { float u = fr(r3 + k * G1), v = fr(r4 + k * G2) * 6.2831853f, r = sqrtf(u); int fl = t->two > 0 && fr(k * .6180339f + r1) < t->two; v3 nn = fl ? mul(t->n, -1) : t->n, gg = fl ? mul(t->g, -1) : t->g, a, bb; basis(nn, &a, &bb); v3 d = add(add(mul(a, cosf(v) * r), mul(bb, sinf(v) * r)), mul(nn, sqrtf(1 - u))); uint32_t *h = &hit[(long)i * N + k]; *h = 0xffffffffu; if (dot(d, gg) <= 0) d = sub(d, mul(gg, 2 * dot(d, gg)));
      v3 o = add(add(t->p, mul(gg, 1.5e-3f)), add(mul(t->dx, fr(r1 + k * G2) - .5f), mul(t->dy, fr(r2 + k * G1) - .5f))); float tm = 1e9f, bu, bv; int id = closest(&solidB, o, d, &tm, &bu, &bv);
      if (id < 0) { if (t->ext) { v3 L = sky(d); float T = through(o, d, 1e9f); sk[0] += L.x * T; sk[1] += L.y * T; sk[2] += L.z * T; } continue; }
      Face *q = &fc[id]; Chart *c = &ch[q->ch]; v3 g = cross(sub(vt[q->i[1]].p, vt[q->i[0]].p), sub(vt[q->i[2]].p, vt[q->i[0]].p)); if (c->two == 0 && dot(g, d) > 0) { back++; continue; } if (c->w == 0) continue;
      float lu = vt[q->i[0]].u * (1 - bu - bv) + vt[q->i[1]].u * bu + vt[q->i[2]].u * bv, lv = vt[q->i[0]].v * (1 - bu - bv) + vt[q->i[1]].v * bu + vt[q->i[2]].v * bv; int m = map[(long)(c->y + (int)(lv * (c->h - 1) + .5f)) * W + c->x + (int)(lu * (c->w - 1) + .5f)]; if (m >= 0) *h = m; }
    bad[i] = (float)back / N; for (int j = 0; j < 3; j++) S[i * 3L + j] = sk[j] / N; }
  fprintf(stderr, "traced\n");
  // bounces: radiance leaving a texel = albedo * value
  float *E = malloc(4L * n * 12), *F = malloc(4L * n * 12); for (int i = 0; i < n; i++) for (int j = 0; j < 12; j++) E[i * 12L + j] = D[i * 12L + j] + (j < 3 ? S[i * 3L + j] : 0);
  for (int it = 0; it < 6; it++) {
#pragma omp parallel for schedule(static, 4096)
    for (int i = 0; i < n; i++) { float a[12] = { 0 }; for (int k = 0; k < N; k++) { uint32_t h = hit[(long)i * N + k]; if (h == 0xffffffffu) continue; if (bad[h] > .4f) continue; float *e = &E[h * 12L], *al = tx[h].al; for (int j = 0; j < 12; j++) a[j] += fminf(e[j], 2.5f) * al[j % 3]; } /* the cap keeps spots right beside a bulb from speckling the room */ for (int j = 0; j < 12; j++) F[i * 12L + j] = a[j] / N; }
#pragma omp parallel for schedule(static, 4096)
    for (int i = 0; i < n; i++) for (int j = 0; j < 12; j++) E[i * 12L + j] = D[i * 12L + j] + (j < 3 ? S[i * 3L + j] : 0) + F[i * 12L + j]; }
  // smooth only the gathered part, inside each chart
  float *R = malloc(4L * n * 12); for (int i = 0; i < n; i++) for (int j = 0; j < 12; j++) R[i * 12L + j] = F[i * 12L + j] + (j < 3 ? S[i * 3L + j] : 0);
  for (int pass = 0; pass < 9; pass++) { // cloth gets more passes than walls and furniture
#pragma omp parallel for schedule(dynamic, 64)
    for (int c = 0; c < NC; c++) { Chart *k = &ch[c]; if (!k->w) continue; int keep = pass >= (k->two > .4f ? 9 : k->two > 0 ? 5 : 3); for (int y = 0; y < k->h; y++) for (int x = 0; x < k->w; x++) { int i = map[(long)(k->y + y) * W + k->x + x]; if (i < 0) continue; if (keep) { memcpy(&F[i * 12L], &R[i * 12L], 48); continue; } float a[12] = { 0 }, ws = 0; for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) { int X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= k->w || Y >= k->h) continue; int m = map[(long)(k->y + Y) * W + k->x + X]; if (m < 0 || bad[m] > .25f) continue; float w = (dx ? 1 : 2) * (dy ? 1 : 2) * fmaxf(0, dot(tx[i].n, tx[m].n)); ws += w; for (int j = 0; j < 12; j++) a[j] += w * R[m * 12L + j]; } for (int j = 0; j < 12; j++) F[i * 12L + j] = ws > 0 ? a[j] / ws : R[i * 12L + j]; } }
    float *t = R; R = F; F = t; }
  char nm[256]; float *o = malloc(4L * P * 4); for (int l = 1; l < 3; l++) { memset(o, 0, 16L * P); for (int i = 0; i < n; i++) { float *z = &o[where[i] * 4L]; v3 p = tx[i].p; float dim = !cut && !inRooms(p, .3f) ? .045f : 1.f; // the outer facade stays calm next to the rooms
    float c[12]; for (int j = 0; j < 12; j++) c[j] = R[i * 12L + j] + D[i * 12L + j]; for (int j = 0; j < 3; j++) z[j] = l == 1 ? c[j] * dim : c[6 + j] + c[9 + j]; z[3] = bad[i] > .25f ? 0 : 1; } snprintf(nm, 256, "%s-%s.raw", av[3], l == 1 ? "dusk" : "lamp"); f = fopen(nm, "wb"); fwrite(o, 16, P, f); fclose(f); }
  fprintf(stderr, "done\n"); return 0;
}
