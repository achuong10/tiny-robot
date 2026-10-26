// Ties the runtime's lifetime to the app's. On Windows the runtime joins a job
// object that kills its processes when the app's last handle closes, including
// after a crash, so no orphan server keeps the model loaded.

#[cfg(windows)]
pub struct Job(windows_sys::Win32::Foundation::HANDLE);

#[cfg(windows)]
unsafe impl Send for Job {}
#[cfg(windows)]
unsafe impl Sync for Job {}

#[cfg(windows)]
impl Job {
    pub fn new() -> Option<Job> {
        use windows_sys::Win32::Foundation::CloseHandle;
        use windows_sys::Win32::System::JobObjects::*;
        unsafe {
            let handle = CreateJobObjectW(std::ptr::null(), std::ptr::null());
            if handle.is_null() {
                return None;
            }
            let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
            info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            let ok = SetInformationJobObject(handle, JobObjectExtendedLimitInformation, &info as *const _ as *const _,
                std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32);
            if ok == 0 {
                CloseHandle(handle);
                return None;
            }
            Some(Job(handle))
        }
    }
    pub fn assign(&self, child: &tokio::process::Child) -> Result<(), String> {
        let process = child.raw_handle().ok_or("The runtime process handle is unavailable.")?;
        let assigned = unsafe { windows_sys::Win32::System::JobObjects::AssignProcessToJobObject(self.0, process as _) };
        if assigned == 0 {
            return Err(format!("Could not attach the runtime to app lifetime cleanup: {}", std::io::Error::last_os_error()));
        }
        Ok(())
    }
    pub fn terminate(&self) -> Result<(), String> {
        if unsafe { windows_sys::Win32::System::JobObjects::TerminateJobObject(self.0, 0) } == 0 {
            return Err(format!("Could not stop the runtime job: {}", std::io::Error::last_os_error()));
        }
        Ok(())
    }
}

#[cfg(windows)]
impl Drop for Job {
    fn drop(&mut self) {
        unsafe { windows_sys::Win32::Foundation::CloseHandle(self.0) };
    }
}

#[cfg(not(windows))]
pub struct Job;

#[cfg(not(windows))]
impl Job {
    pub fn new() -> Option<Job> {
        Some(Job)
    }
    pub fn assign(&self, _child: &tokio::process::Child) -> Result<(), String> { Ok(()) }
    pub fn terminate(&self) -> Result<(), String> { Ok(()) }
}

#[cfg(all(test, windows))]
mod tests {
    use super::Job;
    use std::process::Stdio;
    use std::time::Duration;

    // A fixed Windows helper stays alive long enough to test kernel cleanup.
    // No model, download or external network access is needed.
    fn helper() -> tokio::process::Child {
        let root = std::env::var_os("SystemRoot").expect("SystemRoot");
        tokio::process::Command::new(std::path::PathBuf::from(root).join("System32/ping.exe"))
            .args(["-n", "60", "127.0.0.1"])
            .stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null())
            .kill_on_drop(true).spawn().expect("start fixed test helper")
    }

    #[tokio::test(flavor = "current_thread")]
    async fn closing_job_kills_its_process_even_with_child_handle_alive() {
        let job = Job::new().expect("create cleanup job");
        let mut child = helper();
        job.assign(&child).expect("attach helper");
        assert!(child.try_wait().unwrap().is_none());
        drop(job);
        tokio::time::timeout(Duration::from_secs(3), child.wait()).await
            .expect("job close must terminate helper").expect("reap helper");
    }

    #[tokio::test(flavor = "current_thread")]
    async fn refuses_assignment_without_a_live_process_handle() {
        let job = Job::new().expect("create cleanup job");
        let mut child = helper();
        child.kill().await.expect("stop helper");
        assert!(job.assign(&child).is_err());
    }

    #[tokio::test(flavor = "current_thread")]
    async fn shutdown_terminates_process_without_waiting_for_job_drop() {
        let job = Job::new().expect("create cleanup job");
        let mut child = helper();
        job.assign(&child).expect("attach helper");
        job.terminate().expect("terminate cleanup job");
        tokio::time::timeout(Duration::from_secs(3), child.wait()).await
            .expect("shutdown must terminate helper").expect("reap helper");
        drop(job);
    }
}
