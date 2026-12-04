# Lean 4 Proof: There Are No Natural Numbers `p, q` with `q ≠ 0` and `p² = 2q²`

> **This README was written by Claude (Anthropic).**
> It is based on the project page "4.4 專案：證明 √2 是無理數" from
> *用 Lean 學數學：把證明當程式寫* (cccbook2026). The source page states that its
> content is AI-generated and unverified. Claude read it critically and found problems in its
> proof (see [Corrections](#corrections-to-the-source-page)), so this README documents a
> **corrected** version.
>
> **Verification status:** Claude had no Lean toolchain in its environment, so the code below has
> **not been compiled by Claude**. Run the check in [How to verify](#how-to-verify) before
> relying on it.

---

## 1. What the proof demonstrates

Informally, the classical statement is "√2 is irrational." The project proves its
natural-number core:

```lean
theorem irrational_sqrt_two_nat : ¬ ∃ p q : ℕ, q ≠ 0 ∧ p ^ 2 = 2 * q ^ 2
```

In words: **no fraction `p/q` has a square equal to 2.** If √2 were `p/q`, squaring would give
`p² = 2q²`, so showing this equation has no solution in the naturals (with `q ≠ 0`) rules out
a rational √2.

The proof is the classical argument by **infinite descent**:

1. Suppose `p² = 2q²` with `q ≠ 0`.
2. Then `2 ∣ p²`, and because 2 is prime, `2 ∣ p`. Write `p = 2k`.
3. Substituting gives `4k² = 2q²`, i.e. `q² = 2k²`. Then `2 ∣ q²`, so `2 ∣ q`. Write `q = 2j`.
4. Substituting again gives `k² = 2j²`. This is a new solution `(k, j)` with the **strictly
   smaller** denominator `j < q` (and `j ≠ 0`).
5. Repeating forever would produce an infinite strictly decreasing sequence of naturals,
   which is impossible. Lean encodes this with **strong induction on `q`**.

## 2. The Lean code

```lean
import Mathlib

/-- If p² = 2q² then 2 ∣ p. (2 is prime, so 2 ∣ p² forces 2 ∣ p.) -/
theorem two_dvd_of_sq_eq {p q : ℕ} (h : p ^ 2 = 2 * q ^ 2) : 2 ∣ p := by
  have h2 : 2 ∣ p ^ 2 := ⟨q ^ 2, h⟩
  exact Nat.prime_two.dvd_of_dvd_pow h2

/-- Descent: for every q ≠ 0, no p satisfies p² = 2q². -/
theorem no_sq_eq_two_mul_sq :
    ∀ q : ℕ, q ≠ 0 → ∀ p : ℕ, p ^ 2 ≠ 2 * q ^ 2 := by
  intro q
  induction q using Nat.strong_induction_on with
  | _ q ih =>
    intro hq p hp
    -- p is even: p = 2k
    obtain ⟨k, rfl⟩ := two_dvd_of_sq_eq hp
    have hq2 : q ^ 2 = 2 * k ^ 2 := by nlinarith [hp]
    -- q is even: q = 2j
    obtain ⟨j, rfl⟩ := two_dvd_of_sq_eq hq2
    have hk2 : k ^ 2 = 2 * j ^ 2 := by nlinarith [hq2]
    -- (k, j) is a smaller solution, contradicting the induction hypothesis
    have hj : j < 2 * j := by omega
    exact ih j hj (by omega) k hk2

/-- Main theorem. -/
theorem irrational_sqrt_two_nat : ¬ ∃ p q : ℕ, q ≠ 0 ∧ p ^ 2 = 2 * q ^ 2 := by
  rintro ⟨p, q, hq, hp⟩
  exact no_sq_eq_two_mul_sq q hq p hp

#print axioms irrational_sqrt_two_nat
```

## 3. Why this constitutes a complete proof

"Complete" here means something precise and mechanical, not just "it looks convincing."

1. **The Lean kernel checks every step.** A Lean theorem is a term whose type is the
   statement. When the file compiles, Lean's small trusted kernel has verified that the term
   really has that type. There is no "obvious" or "similarly" to hide behind. Every
   implication, substitution and arithmetic fact must be justified.
2. **No gaps are admitted.** The file contains no `sorry`, `admit`, or new `axiom`. The final
   `#print axioms` should report only Lean's standard foundations (`propext`,
   `Classical.choice`, `Quot.sound`) and never `sorryAx`. That output is the machine-checked
   certificate that nothing was assumed.
3. **The base case is covered by the induction structure.** Strong induction needs no separate
   base case: for the smallest possible `q`, the hypothesis `ih` is vacuous, and the proof
   still goes through. Reaching `ih j …` requires `j < q` and `j ≠ 0`, which are both proved
   (`j < 2j` and `2j ≠ 0` from `hq`). If no such descent were possible, the proof would not
   typecheck.
4. **The only outside facts are library lemmas, themselves checked.** The one nontrivial
   number-theoretic input is `Nat.Prime.dvd_of_dvd_pow` (a prime dividing a power divides the
   base). It is a proven Mathlib theorem, not an assumption.

So *if the file compiles and `#print axioms` shows no `sorryAx`*, the statement
`¬ ∃ p q : ℕ, q ≠ 0 ∧ p ^ 2 = 2 * q ^ 2` is proven, with nothing taken on trust other than
Lean's kernel and the standard axioms.

### Scope: what it does *not* prove

The theorem is about **natural numbers**. It is the arithmetic heart of "√2 is irrational," but
it is not literally `Irrational (Real.sqrt 2)` in Mathlib. The source page leaves the bridge
(real numbers, `Real.sq_sqrt`, and the definition of `Irrational`) as an exercise. Mathlib
itself already contains a full proof of `Irrational (√2)`.

## 4. How to verify

In a Lean 4 + Mathlib project (for example via `lake new myproj math`):

```bash
lake build
```

or paste the file into the [Lean 4 Web editor](https://live.lean-lang.org/) with Mathlib
available, and check that:

- there are no errors or `sorry` warnings, and
- `#print axioms irrational_sqrt_two_nat` lists only `propext`, `Classical.choice`,
  `Quot.sound`.

Likely points of friction across Mathlib versions are the `induction ... with | _ q ih` syntax
and the `nlinarith` steps. If `nlinarith` fails, replace it with
`have : 4 * k ^ 2 = 2 * q ^ 2 := by rw [← hp]; ring` followed by `omega`.

## 5. Corrections to the source page

The original page (cccbook2026, section 4.4) contains an argument that does **not** work as
written. The corrections above are why this README does not simply reproduce its code:

| Issue in the source | Why it is a problem | Fix used here |
|---|---|---|
| Final step: "`q = 2j` contradicts `q ≠ 0`" followed by `exact hq0 (by omega)` | `q = 2j` with `q ≠ 0` is perfectly consistent (e.g. `j = 1`). `omega` cannot prove `2 * j = 0`, so the proof does not close. Showing `p` and `q` are both even is not a contradiction by itself. The classical proof needs *coprimality* or *descent*. | Strong induction on `q` (descent) |
| `Nat.Prime.dvd_of_dvd_pow Nat.prime_two h (by norm_num)` | In Mathlib this lemma takes only the primality proof and the divisibility hypothesis, with no `n ≠ 0` argument, so the extra argument is an error. | `Nat.prime_two.dvd_of_dvd_pow h2` |
| Lemma B claims `omega` proves `(2*k)^2 = 2*q^2 → q^2 = 2*k^2` | `omega` treats `(2*k)^2` as an unrelated atom, not `4 * k^2`, so it cannot connect the two sides. | `nlinarith` (or `ring` then `omega`) |
| Prose claim that "the left side's power of 2 is even, the right odd" | Not used in the Lean proof, and gives no precise argument. | Replaced by the descent argument |

The page's observation that restating the claim as `p² = 2q²` avoids fractions and `gcd` is
sound and is kept here.

---

*README authored by Claude (Anthropic). The Lean code was reasoned through but not
machine-checked by Claude; please compile it yourself.*
