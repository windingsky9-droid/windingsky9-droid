/* A planet made by one formula: the power-8 Mandelbulb, ray-marched with soft shadows.
   gcc -O3 -march=native -ffast-math -fopenmp bulb.c -lm -o bulb && ./bulb 1692 1000 2 out.rgba     (last number: samples per side of a pixel) */
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
typedef struct { float x, y, z; } V;
static V v(float x, float y, float z) { V r = {x, y, z}; return r; }
static V add(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
static V mul(V a, float k) { return v(a.x * k, a.y * k, a.z * k); }
static float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static V norm(V a) { return mul(a, 1 / sqrtf(dot(a, a))); }
static V cross(V a, V b) { return v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static float clampf(float a, float lo, float hi) { return a < lo ? lo : a > hi ? hi : a; }
static float smooth(float a, float b, float x) { x = clampf((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }

/* distance to the surface; trap remembers how close the orbit came to the centre, the axes and a sphere */
static float bulb(V p, int it, float *trap) {
    V z = p; float dr = 1, r = 0, t0 = 9, t1 = 9, t2 = 9;
    for (int i = 0; i < it; i++) {
        r = sqrtf(dot(z, z));
        if (r > 2) break;
        float th = acosf(clampf(z.z / r, -1, 1)) * 8, ph = atan2f(z.y, z.x) * 8, r2 = r * r, r4 = r2 * r2, r7 = r4 * r2 * r, r8 = r4 * r4;
        dr = 8 * r7 * dr + 1;
        float s = sinf(th);
        z = add(mul(v(s * cosf(ph), s * sinf(ph), cosf(th)), r8), p);
        t0 = fminf(t0, dot(z, z)); t1 = fminf(t1, fabsf(z.x) + fabsf(z.y) * .5f); t2 = fminf(t2, fabsf(sqrtf(dot(z, z)) - .85f));
    }
    if (trap) { trap[0] = sqrtf(t0); trap[1] = t1; trap[2] = t2; }
    return .5f * logf(fmaxf(r, 1e-6f)) * r / dr;
}
static float shade(V o, V d, float k) {
    float res = 1, t = .004f;
    for (int i = 0; i < 70 && t < 2.6f; i++) { float h = bulb(add(o, mul(d, t)), 8, 0); res = fminf(res, k * h / t); if (res < .004f) return 0; t += clampf(h, .004f, .10f); }
    return clampf(res, 0, 1);
}
int main(int c, char **a) {
    int W = atoi(a[1]), H = atoi(a[2]), S = atoi(a[3]);
    float *out = calloc((size_t)W * H * 4, sizeof(float));
    V eye = v(c > 5 ? atof(a[5]) : .25f, c > 6 ? atof(a[6]) : -.75f, c > 7 ? atof(a[7]) : 2.75f), at = v(0, 0, .02f), f = norm(add(at, mul(eye, -1))), rt = norm(cross(f, v(.10f, 0, 1))), up = cross(rt, f);
    V sun = norm(v(-.75f, -.55f, .85f)), rim = norm(v(.9f, .75f, .12f)), low = norm(v(.5f, -.7f, -.7f));
    float fov = .455f;
    #pragma omp parallel for schedule(dynamic, 6)
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
        float acc[4] = {0};
        for (int s = 0; s < S * S; s++) {
            float px = (2 * (x + (s % S + .5f) / S) - W) / H, py = (H - 2 * (y + (s / S + .5f) / S)) / H;
            V d = norm(add(f, add(mul(rt, px * fov), mul(up, py * fov))));
            float b = dot(eye, d), cc = dot(eye, eye) - 2.6f, disc = b * b - cc, near = 9, col[3] = {0}, al = 0;
            if (disc > 0) {
                float t = fmaxf(0, -b - sqrtf(disc)), end = -b + sqrtf(disc), h = 0; int i = 0, hit = 0;
                for (; i < 260 && t < end; i++) { h = bulb(add(eye, mul(d, t)), 9, 0); near = fminf(near, h); if (h < .00042f * t) { hit = 1; break; } t += h * .92f; }
                if (hit) {
                    V p = add(eye, mul(d, t)); float e = .0007f * t, tr[3];
                    V n = norm(v(bulb(add(p, v(e, 0, 0)), 9, 0) - bulb(add(p, v(-e, 0, 0)), 9, 0), bulb(add(p, v(0, e, 0)), 9, 0) - bulb(add(p, v(0, -e, 0)), 9, 0), bulb(add(p, v(0, 0, e)), 9, 0) - bulb(add(p, v(0, 0, -e)), 9, 0)));
                    bulb(p, 9, tr);
                    float ao = 0, w = 1; for (int k = 1; k <= 5; k++) { float q = .016f * k * k * .6f + .004f; ao += w * (q - bulb(add(p, mul(n, q)), 7, 0)); w *= .62f; }
                    ao = clampf(1 - 7.5f * ao, 0, 1);
                    float g = smooth(.52f, .93f, tr[0]), m = smooth(.02f, .30f, tr[1]), q = smooth(.0f, .13f, tr[2]);
                    float deep[3] = {.02f, .11f, .62f}, teal[3] = {.03f, .66f, .62f}, gold[3] = {1.0f, .55f, .11f}, rose[3] = {.80f, .04f, .20f}, base[3], pit = smooth(.80f, .42f, sqrtf(dot(p, p)));
                    for (int k = 0; k < 3; k++) { float u = deep[k] + (teal[k] - deep[k]) * m, z = rose[k] + (gold[k] - rose[k]) * smooth(.15f, .85f, q + .35f * m); base[k] = u + (z - u) * g * (1 - .92f * pit); }
                    V o2 = add(p, mul(n, .0024f));
                    float sh = shade(o2, sun, 11), nl = fmaxf(0, dot(n, sun)) * sh, nr = fmaxf(0, dot(n, rim)), nb = fmaxf(0, dot(n, low));
                    V hv = norm(add(sun, mul(d, -1))); float sp = powf(fmaxf(0, dot(n, hv)), 60) * sh, fr = powf(1 - fmaxf(0, -dot(n, d)), 3);
                    V hr = norm(add(rim, mul(d, -1))); float sr = powf(fmaxf(0, dot(n, hr)), 34);
                    float L[3] = {2.7f, 2.45f, 2.15f}, R[3] = {.35f, .75f, 2.3f}, B[3] = {.75f, .25f, .75f}, A[3] = {.30f, .33f, .52f};
                    for (int k = 0; k < 3; k++) col[k] = base[k] * (L[k] * nl + (R[k] * nr * .9f + B[k] * nb * .55f + A[k] * (.6f + .4f * n.z)) * ao) + (sp * L[k] * 1.10f + sr * R[k] * .35f * ao) * (.35f + .65f * base[k]) + fr * ao * (k == 2 ? .30f : k ? .14f : .12f) + pit * base[k] * .55f;
                    al = 1;
                }
            }
            float halo = al ? 0 : (expf(-near * 30) * .55f + expf(-near * 7) * .20f) * smooth(.62f, .20f, near);
            float hc[3] = {.35f, .50f, 1.0f};
            for (int k = 0; k < 3; k++) acc[k] += al ? col[k] : halo * hc[k];
            acc[3] += al;
        }
        for (int k = 0; k < 4; k++) out[((size_t)y * W + x) * 4 + k] = acc[k] / (S * S);
    }
    FILE *fo = fopen(a[4], "wb"); fwrite(out, sizeof(float), (size_t)W * H * 4, fo); fclose(fo); return 0;
}
