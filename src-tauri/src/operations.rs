use std::sync::Mutex;
use tokio_util::sync::CancellationToken;

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Kind { Download, Load, Generate, Remove, Unload }

// A cancelled operation still owns the gate until its process/transport cleanup
// finishes. In particular, an old generation cannot tear down a new runtime.
#[derive(Default)]
pub struct Operations { active: Mutex<Option<(Kind, String, CancellationToken)>> }
pub struct Guard<'a> { owner: &'a Operations, pub cancel: CancellationToken }
impl Operations {
    pub fn begin(&self, kind: Kind, identity: &str) -> Result<Guard<'_>, String> {
        if identity.is_empty() || identity.len() > 128 { return Err("Invalid operation identity.".into()); }
        let mut active = self.active.lock().unwrap();
        if active.is_some() { return Err("Another model operation is still finishing. Try again when it stops.".into()); }
        let cancel = CancellationToken::new();
        *active = Some((kind, identity.into(), cancel.clone()));
        Ok(Guard { owner: self, cancel })
    }
    pub fn cancel(&self, kind: Kind, identity: &str) {
        if let Some((active, current, token)) = self.active.lock().unwrap().as_ref() {
            if *active == kind && current == identity { token.cancel(); }
        }
    }
    pub fn cancel_all(&self) {
        if let Some((_, _, token)) = self.active.lock().unwrap().as_ref() { token.cancel(); }
    }
}
impl Drop for Guard<'_> {
    fn drop(&mut self) { *self.owner.active.lock().unwrap() = None; }
}

#[cfg(test)]
mod tests {
    use super::*;
    const KINDS: [Kind; 5] = [Kind::Download, Kind::Load, Kind::Generate, Kind::Remove, Kind::Unload];
    #[test]
    fn every_model_mutation_excludes_every_other_until_cleanup_finishes() {
        for first in KINDS {
            let gate = Operations::default();
            let guard = gate.begin(first, "one").unwrap();
            for next in KINDS { assert!(gate.begin(next, "two").is_err()); }
            gate.cancel(first, "one");
            assert!(guard.cancel.is_cancelled());
            for next in KINDS { assert!(gate.begin(next, "two").is_err()); }
            drop(guard);
            assert!(gate.begin(Kind::Load, "two").is_ok());
        }
    }
    #[test]
    fn unrelated_or_old_cancellation_cannot_cancel_a_new_operation() {
        let gate = Operations::default();
        drop(gate.begin(Kind::Load, "old").unwrap());
        let current = gate.begin(Kind::Load, "new").unwrap();
        gate.cancel(Kind::Generate, "new");
        gate.cancel(Kind::Load, "old");
        assert!(!current.cancel.is_cancelled());
        gate.cancel_all();
        assert!(current.cancel.is_cancelled());
    }
}
