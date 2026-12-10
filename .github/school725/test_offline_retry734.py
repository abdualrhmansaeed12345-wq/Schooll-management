"""A transient read failure is not proof of offline, and must not replay controls."""
import unittest
from test_offline_navigation730 import OfflineContracts, CONNECTIVITY, DATA_OFF, WIFI_OFF, result, PRIVATE

class OfflineReadRecovery734(OfflineContracts):
    def test_observed_255_connectivity_failure_retries_read_and_requires_later_positive_evidence(self):
        original=self.device.run; failures=[]
        def transient(arguments, **options):
            if not self.device.wifi and arguments[-1]=='dumpsys connectivity' and not failures:
                failures.append(True)
                self.device.after_overrides[CONNECTIVITY]=result(255,stderr=PRIVATE)
                try:return original(arguments,**options)
                finally:self.device.after_overrides.pop(CONNECTIVITY)
            return original(arguments,**options)
        self.mocks[1].side_effect=transient
        proof=self.run_offline()
        self.assertTrue(proof['operatingSystemOfflineVerified'])
        self.assertEqual(proof['inconclusiveObservations734'],1)
        self.assertEqual(proof['observationsAfterControls'],2)
        self.assertEqual(proof['after']['observationExitCodes']['connectivity'],0)
        self.assertEqual(self.device.commands.count(DATA_OFF),1)
        self.assertEqual(self.device.commands.count(WIFI_OFF),1)
        self.assertNotIn(PRIVATE,str(proof))

    def test_persistent_unknown_connectivity_never_publishes_success(self):
        self.device.after_overrides[CONNECTIVITY]=result(255,stderr=PRIVATE)
        with self.assertRaisesRegex(RuntimeError,'diagnostic'):
            self.run_offline()
        proof=self.failure()
        self.assertFalse(proof['operatingSystemOfflineVerified'])
        self.assertEqual(proof['inconclusiveObservations734'],3)
        self.assertLess(self.clock.now,self.device.deadline)
        self.assertEqual(self.device.commands.count(DATA_OFF),1)
        self.assertEqual(self.device.commands.count(WIFI_OFF),1)

if __name__=='__main__':unittest.main()
