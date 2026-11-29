//! Minimal big-endian bigint helpers for the Monolith check: p * q == N (up to 2048-bit).
//! Schoolbook multiply on u32 limbs: 32x32 limbs = 1,024 multiply-adds (well under the CU budget).

fn limbs_le(be: &[u8]) -> Vec<u32> {
    let mut out = Vec::with_capacity(be.len() / 4 + 1);
    let mut i = be.len();
    while i > 0 {
        let start = i.saturating_sub(4);
        let mut w: u32 = 0;
        for &b in &be[start..i] {
            w = (w << 8) | b as u32;
        }
        out.push(w);
        i = start;
    }
    trim(&mut out);
    out
}

fn trim(v: &mut Vec<u32>) {
    while let Some(&0) = v.last() {
        v.pop();
    }
}

/// value > 1
pub fn gt_one(be: &[u8]) -> bool {
    let l = limbs_le(be);
    !(l.is_empty() || (l.len() == 1 && l[0] == 1))
}

pub fn mul(a_be: &[u8], b_be: &[u8]) -> Vec<u32> {
    let a = limbs_le(a_be);
    let b = limbs_le(b_be);
    if a.is_empty() || b.is_empty() {
        return vec![];
    }
    let mut r = vec![0u32; a.len() + b.len()];
    for i in 0..a.len() {
        let mut carry: u64 = 0;
        let ai = a[i] as u64;
        for j in 0..b.len() {
            let t = ai * (b[j] as u64) + (r[i + j] as u64) + carry;
            r[i + j] = t as u32;
            carry = t >> 32;
        }
        r[i + b.len()] = carry as u32;
    }
    trim(&mut r);
    r
}

/// p * q == n, all big-endian.
pub fn product_equals(p_be: &[u8], q_be: &[u8], n_be: &[u8]) -> bool {
    mul(p_be, q_be) == limbs_le(n_be)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn be(x: u128) -> Vec<u8> {
        x.to_be_bytes().to_vec()
    }

    #[test]
    fn small_products() {
        assert!(product_equals(&be(3), &be(5), &be(15)));
        assert!(!product_equals(&be(3), &be(5), &be(16)));
        let p: u128 = 18446744073709551557; // 2^64 - 59 (prime)
        let q: u128 = 18446744073709551533; // 2^64 - 83 (prime)
        let n = p * q; // < 2^128, fits
        assert!(product_equals(&be(p), &be(q), &be(n)));
        assert!(!product_equals(&be(p), &be(q), &be(n + 2)));
        assert!(!product_equals(&be(p + 2), &be(q), &be(n)));
    }

    #[test]
    fn leading_zeros_and_ones() {
        assert!(product_equals(&[0, 0, 3], &[0, 7], &[21]));
        assert!(!gt_one(&[0, 0, 1]));
        assert!(!gt_one(&[0]));
        assert!(gt_one(&[0, 2]));
    }
}
