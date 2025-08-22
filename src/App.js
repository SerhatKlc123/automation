import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Button,
  NativeSelect,
  Text,
  VStack,
  HStack,
  Checkbox,
  RadioGroup,
  RadioGroupItem,
  RadioGroupItemControl,
  RadioGroupItemText,
  RadioGroupLabel,
  Stack,
  Badge,
  Grid,
  GridItem,
  Code,
  Flex,
  Progress,
  Accordion,
  AccordionItem,
  AccordionItemTrigger,
  AccordionItemContent,
  AccordionItemIndicator,
} from '@chakra-ui/react';
import { Play, CheckCircle, XCircle, RefreshCw } from 'lucide-react';

const API_BASE = 'http://localhost:3001/api';

const PlaywrightTestRunner = () => {
  const [clients, setClients] = useState([]);
  const [selectedClient, setSelectedClient] = useState('');
  const [availableTests, setAvailableTests] = useState([]);
  const [selectedTests, setSelectedTests] = useState([]);
  const [runAll, setRunAll] = useState('true');
  const [isRunning, setIsRunning] = useState(false);
  const [testResults, setTestResults] = useState([]);
  const [expandedVideos, setExpandedVideos] = useState(new Set());
  const [currentRunningTest, setCurrentRunningTest] = useState('');
  const [totalTests, setTotalTests] = useState(0);
  const [completedTests, setCompletedTests] = useState(0);

  useEffect(() => {
    loadClients();
  }, []);

  useEffect(() => {
    if (selectedClient) {
      loadTests(selectedClient);
    } else {
      setAvailableTests([]);
      setSelectedTests([]);
      setTestResults([]);
    }
  }, [selectedClient]);

  const loadClients = async () => {
    try {
      const response = await fetch(`${API_BASE}/clients`);
      const clientList = await response.json();
      if (Array.isArray(clientList) && clientList.length > 0) {
        if (typeof clientList[0] === 'string') {
          setClients(clientList.map(name => ({ name, description: '', baseURL: '' })));
        } else {
          setClients(clientList);
        }
      }
    } catch (error) {
      console.error('Failed to load clients:', error);
      setClients([
        { name: 'UK Field Service', description: 'UK Field Service platform tests', baseURL: 'https://ukfieldservice.com' },
        { name: 'Client A', description: 'Client A website tests', baseURL: 'https://clienta.example.com' },
        { name: 'Client B', description: 'Client B platform tests', baseURL: 'https://clientb.example.com' }
      ]);
    }
  };

  const loadTests = async (client) => {
    try {
      const response = await fetch(`${API_BASE}/tests/${client}`);
      const tests = await response.json();
      setAvailableTests(tests);
      setSelectedTests([]);
      setTestResults([]);
    } catch (error) {
      console.error('Failed to load tests:', error);
      setAvailableTests(['login.spec.js', 'dashboard.spec.js', 'profile.spec.js']);
    }
  };

  const runTests = async () => {
    if (!selectedClient) {
      alert('Please select a client first');
      return;
    }

    if (runAll === 'false' && selectedTests.length === 0) {
      alert('Please select at least one test to run');
      return;
    }

    setIsRunning(true);
    setTestResults([]);
    setCurrentRunningTest('');
    setCompletedTests(0);

    try {
      const response = await fetch(`${API_BASE}/run-tests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client: selectedClient, tests: selectedTests, runAll: runAll === 'true' }),
      });

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              handleTestUpdate(data);
            } catch (e) {
              console.error('Failed to parse SSE data:', e);
            }
          }
        }
      }
    } catch (error) {
      console.error('Failed to run tests:', error);
      alert('Failed to run tests. Make sure the backend server is running.');
    }

    setIsRunning(false);
    setCurrentRunningTest('');
  };

  const handleTestUpdate = (data) => {
    switch (data.type) {
      case 'start':
        setTotalTests(data.totalTests);
        setCompletedTests(0);
        break;
      case 'running':
        setCurrentRunningTest(data.test);
        break;
      case 'result':
        setTestResults(prev => [...prev, {
          name: data.test,
          status: data.status,
          error: data.error,
          duration: data.duration
        }]);
        setCompletedTests(prev => prev + 1);
        setCurrentRunningTest('');
        break;
      case 'complete':
        setCurrentRunningTest('');
        break;
      case 'error':
        console.error('Test execution error:', data.error);
        alert(`Test execution failed: ${data.error}`);
        break;
      default:
        console.log('Unknown update type:', data.type);
    }
  };

  const handleTestSelection = (testName, checked) => {
    if (checked) setSelectedTests(prev => [...prev, testName]);
    else setSelectedTests(prev => prev.filter(t => t !== testName));
  };

  const toggleVideo = (testName) => {
    setExpandedVideos(prev => {
      const newSet = new Set(prev);
      if (newSet.has(testName)) newSet.delete(testName);
      else newSet.add(testName);
      return newSet;
    });
  };

  const formatDuration = (ms) => ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`;

  const progress = totalTests > 0 ? (completedTests / totalTests) * 100 : 0;
  const passedTests = testResults.filter(r => r.status === 'pass').length;
  const failedTests = testResults.filter(r => r.status === 'fail').length;
  const successRate = testResults.length > 0 ? Math.round((passedTests / testResults.length) * 100) : 0;

  return (
    <Box bg="gray.50" minH="100vh">
      <Container maxW="6xl" py={6}>
        <Box bg="white" rounded="lg" shadow="sm" p={6}>
          <Heading size="xl" mb={8} color="gray.800">
            <HStack>
              <Box color="blue.600"><RefreshCw size={32} /></Box>
              <Text>Gatekeeper</Text>
            </HStack>
          </Heading>

          {/* Client Selection */}
          <Box mb={6} p={4} bg="blue.50" rounded="lg" borderWidth="1px" borderColor="blue.200">
            <Heading size="md" mb={3} color="blue.800">Select Client</Heading>
            <NativeSelect.Root
              value={selectedClient}
              onValueChange={(details) => setSelectedClient(details.value)}
              disabled={isRunning}
            >
              <NativeSelect.Field
                placeholder="Choose a client..."
                bg="white"
                borderColor="blue.300"
              >
                <option value="">Choose a client...</option>
                {clients.map(client => (
                  <option key={client.name} value={client.name}>{client.name}{client.description ? ` - ${client.description}` : ''}</option>
                ))}
              </NativeSelect.Field>
            </NativeSelect.Root>
            {selectedClient && clients.find(c => c.name === selectedClient)?.baseURL && (
              <Text fontSize="sm" color="blue.600" mt={2}>
                Base URL: {clients.find(c => c.name === selectedClient).baseURL}
              </Text>
            )}
          </Box>

          {/* Test Selection */}
          {selectedClient && (
            <Box mb={6} p={4} bg="green.50" rounded="lg" borderWidth="1px" borderColor="green.200">
              <Heading size="md" mb={3} color="green.800">Select Tests</Heading>

              <RadioGroup.Root
                value={runAll}
                onValueChange={(details) => setRunAll(details.value)}
                disabled={isRunning}
              >
                <Stack spacing={4} direction="column">
                  <RadioGroup.Item value="true">
                    <RadioGroup.ItemControl />
                    <RadioGroup.ItemText>Run All Tests ({availableTests.length})</RadioGroup.ItemText>
                  </RadioGroup.Item>
                  <RadioGroup.Item value="false">
                    <RadioGroup.ItemControl />
                    <RadioGroup.ItemText>Select Specific Tests</RadioGroup.ItemText>
                  </RadioGroup.Item>
                </Stack>
              </RadioGroup.Root>

              {runAll === 'false' && (
                <Box ml={6} p={3} bg="white" rounded="md" borderWidth="1px" borderColor="gray.200" mt={4}>
                  {availableTests.length > 0 ? (
                    <VStack spacing={2} align="start">
                      {availableTests.map(test => (
                        <Checkbox
                          key={test}
                          isChecked={selectedTests.includes(test)}
                          onChange={(e) => handleTestSelection(test, e.target.checked)}
                          isDisabled={isRunning}
                        >
                          <Code fontSize="sm">{test}</Code>
                        </Checkbox>
                      ))}
                    </VStack>
                  ) : (
                    <Text fontSize="sm" color="gray.500">No test files found for this client</Text>
                  )}
                </Box>
              )}
            </Box>
          )}

          {/* Run Button */}
          {selectedClient && (
            <Box mb={6}>
              <Button
                onClick={runTests}
                isDisabled={isRunning || (runAll === 'false' && selectedTests.length === 0) || availableTests.length === 0}
                colorScheme="blue"
                size="lg"
              >
                <Play size={20} />
                {isRunning ? ' Running Tests...' : ' Run Tests'}
              </Button>

              {/* Progress Bar */}
              {isRunning && totalTests > 0 && (
                <Box mt={4}>
                  <Flex justify="space-between" fontSize="sm" color="gray.600" mb={1}>
                    <Text>Progress: {completedTests}/{totalTests}</Text>
                    <Text>{Math.round(progress)}%</Text>
                  </Flex>
                  <Progress value={progress} colorScheme="blue" size="md" />
                  {currentRunningTest && (
                    <Text fontSize="sm" color="gray.600" mt={2}>
                      Currently running: <Code fontWeight="medium">{currentRunningTest}</Code>
                    </Text>
                  )}
                </Box>
              )}
            </Box>
          )}

          {/* Test Results */}
          {testResults.length > 0 && (
            <Box p={4} bg="gray.50" rounded="lg" borderWidth="1px" borderColor="gray.200">
              <Heading size="md" mb={4} color="gray.700">Test Results</Heading>
              <VStack spacing={3} align="stretch">
                {testResults.map((result, index) => (
                  <Box key={index} bg="white" p={4} rounded="md" borderWidth="1px" borderColor="gray.200" shadow="sm">
                    <Flex align="center" justify="space-between">
                      <HStack spacing={3}>
                        {result.status === 'pass' ? (
                          <Box color="green.500"><CheckCircle size={24} /></Box>
                        ) : (
                          <Box color="red.500"><XCircle size={24} /></Box>
                        )}
                        <Code fontWeight="medium">{result.name}</Code>
                        <Badge colorScheme={result.status === 'pass' ? 'green' : 'red'} px={3} py={1}>
                          {result.status === 'pass' ? 'PASS' : 'FAIL'}
                        </Badge>
                        {result.duration && (
                          <Badge variant="outline" fontSize="xs">{formatDuration(result.duration)}</Badge>
                        )}
                      </HStack>
                      {result.status === 'fail' && result.error && (
                        <Button onClick={() => toggleVideo(result.name)} size="sm" colorScheme="blue" variant="outline">
                          {expandedVideos.has(result.name) ? 'Hide Video' : 'Show Video'}
                        </Button>
                      )}
                    </Flex>

                    {result.status === 'fail' && result.error && (
                      <Accordion.Root mt={4} collapsible>
                        <Accordion.Item value="error-details">
                          <Accordion.ItemTrigger
                            bg="red.50"
                            _hover={{ bg: 'red.100' }}
                            borderWidth="1px"
                            borderColor="red.200"
                            rounded="md"
                            p={3}
                          >
                            <Box flex="1" textAlign="left" color="red.800" fontWeight="semibold" display="flex" alignItems="center">
                              <XCircle size={16} style={{ marginRight: '4px' }} /> Error Details
                            </Box>
                            <Accordion.ItemIndicator />
                          </Accordion.ItemTrigger>
                          <Accordion.ItemContent pb={4} bg="white">
                            <Code display="block" whiteSpace="pre-wrap" fontSize="sm" color="red.700" bg="red.50" p={3} rounded="md" overflowX="auto">
                              {result.error}
                            </Code>
                          </Accordion.ItemContent>
                        </Accordion.Item>
                      </Accordion.Root>
                    )}

                    {result.status === 'fail' && expandedVideos.has(result.name) && (
                      <Box mt={4} p={4} bg="blue.50" borderWidth="1px" borderColor="blue.200" rounded="lg">
                        <Heading size="sm" color="blue.800" mb={3}>🎥 Test Video: {result.name}</Heading>
                        <video controls style={{ width: '100%', maxWidth: '600px', borderRadius: '8px' }}>
                          <source src="videos/video.webm" type="video/webm" />
                          Your browser does not support the video tag.
                        </video>
                      </Box>
                    )}
                  </Box>
                ))}
              </VStack>

              {/* Summary */}
              <Box mt={6} p={4} bg="white" rounded="lg" borderWidth="1px" borderColor="gray.200">
                <Heading size="sm" color="gray.700" mb={3}>Test Summary</Heading>
                <Grid templateColumns="repeat(2, 1fr)" gap={3}>
                  <GridItem>
                    <Flex justify="space-between" align="center" bg="blue.50" p={3} rounded="md">
                      <Text fontSize="sm" color="blue.700" fontWeight="medium">Total</Text>
                      <Text fontSize="2xl" fontWeight="bold" color="blue.600">{testResults.length}</Text>
                    </Flex>
                  </GridItem>
                  <GridItem>
                    <Flex justify="space-between" align="center" bg="green.50" p={3} rounded="md">
                      <Text fontSize="sm" color="green.700" fontWeight="medium">Passed</Text>
                      <Text fontSize="2xl" fontWeight="bold" color="green.600">{passedTests}</Text>
                    </Flex>
                  </GridItem>
                  <GridItem>
                    <Flex justify="space-between" align="center" bg="red.50" p={3} rounded="md">
                      <Text fontSize="sm" color="red.700" fontWeight="medium">Failed</Text>
                      <Text fontSize="2xl" fontWeight="bold" color="red.600">{failedTests}</Text>
                    </Flex>
                  </GridItem>
                  <GridItem>
                    <Flex justify="space-between" align="center" bg="gray.50" p={3} rounded="md">
                      <Text fontSize="sm" color="gray.700" fontWeight="medium">Success Rate</Text>
                      <Text fontSize="2xl" fontWeight="bold" color="gray.600">{successRate}%</Text>
                    </Flex>
                  </GridItem>
                </Grid>
              </Box>
            </Box>
          )}
        </Box>
      </Container>
    </Box>
  );
};

export default PlaywrightTestRunner;
